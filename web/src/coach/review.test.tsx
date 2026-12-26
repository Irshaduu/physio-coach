import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Line } from '../engine';
import type { Manner } from '../voice';

const speaker = vi.hoisted(() => ({
  say: vi.fn((_lines: Line[]) => new Promise<void>((resolve) => setTimeout(resolve, 100))),
  silence: vi.fn(),
  unlock: vi.fn(),
}));
vi.mock('../voice', async (original) => ({
  ...(await original<typeof import('../voice')>()),
  createVoice: () => speaker,
  loadFixedClips: vi.fn(),
}));

const MINUTE = 60_000;
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('review: the session', () => {
  let db: typeof import('../db');
  let coach: typeof import('.');

  /** One more tab, or the app opened again: its own memory, the same phone. */
  async function openTab() {
    vi.resetModules();
    const tab = { db: await import('../db'), coach: await import('.') };
    await tab.db.openPhone();
    return tab;
  }
  const show = (of = coach) =>
    renderHook(() => ({ run: of.useRun(), open: of.useOpenSession() })).result;
  type Screen = ReturnType<typeof show>;

  async function press(start: () => void, of = coach) {
    const screen = show(of);
    act(start);
    await waitFor(() => expect(screen.current.run?.state.status).toBe('running'));
    return screen;
  }

  async function countTo(screen: Screen, rep: number) {
    for (let step = 0; step < 2000; step++) {
      const cue = screen.current.run?.cue;
      if (cue?.phase === 'hold' && cue.rep === rep && cue.second === 1) return;
      await pass(100);
    }
    throw new Error(`Never came to rep ${rep}`);
  }
  const front = () => act(() => void document.dispatchEvent(new Event('visibilitychange')));

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 11, 26, 9));
    speaker.say.mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 100)));
    ({ db, coach } = await openTab());
    const numbers = { reps: 5, hold_seconds: 2, rest_seconds: 1 };
    await db.saveWorkout({ id: 'id-Curl', name: 'Curl', description: '', ...numbers });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    act(() => coach.stop());
    await pass(300);
    cleanup();
    await db.saveRun(null);
    vi.useRealTimers();
  });

  it('keeps a paused session and its reps when the phone could not save it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const screen = await press(coach.startSession);
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('no room', 'QuotaExceededError');
    });
    await countTo(screen, 3);
    act(() => coach.pause());
    front();
    await pass(300);
    expect(screen.current.run?.state).toMatchObject({ status: 'paused', done: [2] });
  });

  it('is still there after the screen was locked in the first rep', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 1);
    vi.setSystemTime(Date.now() + 10_000);
    front(); // the app is told it is back, and the late timer runs before the phone's answer
    act(() => void vi.advanceTimersByTime(1000));
    await pass(300);
    expect(screen.current.run?.state).toMatchObject({ status: 'paused', away: true });
  });

  it('does not begin to count when the screen was left while it was starting', async () => {
    const screen = show();
    act(() => {
      coach.startSession();
      coach.pause(); // back, before the list was read
    });
    await pass(500);
    expect(screen.current.run?.state.status).not.toBe('running');
  });

  it('closes a session that was paused for more than an hour, also on Skip', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    act(() => coach.pause());
    vi.setSystemTime(Date.now() + 61 * MINUTE);
    act(() => coach.skip());
    await pass(300);
    expect(screen.current.run?.state.status).toBe('stopped');
  });

  it('keeps every rep when a second tab ended the same session', async () => {
    const before = new Set((await readSessions()).map(({ id }) => id));
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    const other = await openTab();
    const second = await press(other.coach.startSession, other.coach);
    act(() => other.coach.stop());
    expect(second.current.run?.state.status).toBe('stopped');
    for (let second = 0; second < 40; second++) await pass(1000);
    expect(screen.current.run?.state).toMatchObject({ status: 'finished', done: [5] });
    await pass(300);
    const mine = (await readSessions()).filter(({ id }) => !before.has(id));
    expect(Math.max(...mine.map(({ done }) => done))).toBe(5);
  });

  async function readSessions() {
    const { result } = renderHook(() => db.useSessions());
    await waitFor(() => expect(result.current).toBeDefined());
    return result.current ?? [];
  }
});

describe('review: the voice', () => {
  let made: { text: string; voice?: SpeechSynthesisVoice; onstart?: () => void }[] = [];
  let speak: (words: SpeechSynthesisUtterance) => void;
  let voices: { lang: string; name: string; localService: boolean }[];
  let blobs: Blob[];
  let audio: 'plays' | 'refuses';
  let manner: Manner;

  const speaks = (words: SpeechSynthesisUtterance, after = 50, lasts = 500) => {
    setTimeout(() => words.onstart?.({} as never), after);
    setTimeout(() => words.onend?.({} as never), after + lasts);
  };
  const makeVoice = async () =>
    (await vi.importActual<typeof import('../voice')>('../voice')).createVoice(async () => manner);
  async function time(said: Promise<void>) {
    const start = Date.now();
    let end = -1;
    void said.then(() => {
      end = Date.now() - start;
    });
    await vi.advanceTimersByTimeAsync(60_000);
    return end;
  }
  const HOLD: Line[] = [{ say: 'phrase', id: 'hold' }];

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    made = [];
    blobs = [];
    audio = 'plays';
    speak = speaks;
    voices = [{ lang: 'en-GB', name: 'Daniel', localService: true }];
    manner = { language: 'en', voice: null, speed: 1, person: '', items: [] };
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      blobs.push(blob as Blob);
      return `blob:${blobs.length}`;
    });
    vi.stubGlobal('speechSynthesis', {
      speaking: false,
      pending: false,
      getVoices: () => voices,
      cancel() {},
      speak(words: SpeechSynthesisUtterance) {
        if (!words.text) return;
        made.push(words as never);
        speak(words);
      },
    });
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        constructor(public text: string) {}
      },
    );
    vi.stubGlobal(
      'Audio',
      class {
        duration = 0.15;
        onloadedmetadata?: () => void;
        onended?: () => void;
        async play() {
          if (audio === 'refuses') throw new Error('NotAllowedError');
          this.onloadedmetadata?.();
          setTimeout(() => this.onended?.(), 150);
        }
        pause() {}
      },
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('speaks again after one line that never began', async () => {
    const coach = await makeVoice();
    speak = () => {}; // the phone's voice is still waking up
    await time(coach.say(HOLD));
    speak = speaks;
    await time(coach.say(HOLD));
    expect(made).toHaveLength(2);
  });

  it('is not cut off because it began late', async () => {
    const coach = await makeVoice();
    speak = (words) => speaks(words, 2000, 3500);
    const text = 'And relax. Well done.'; // 4 words: a limit of 3.6 s
    const said = await time(coach.say([{ say: 'phrase', id: 'last_relax' }]));
    expect(made[0]?.text).toBe(text);
    expect(said).toBe(5500);
  });

  it('gives a description of several lines its time', async () => {
    const description = Array(12).fill('Slowly').join('\n');
    const numbers = { reps: 1, hold_seconds: 1, rest_seconds: 0 };
    manner.items = [{ workout_id: 'mine', name: 'Curl', description, body_part: null, ...numbers }];
    speak = (words) => speaks(words, 50, 4500);
    const coach = await makeVoice();
    expect(await time(coach.say([{ say: 'description', workout_id: 'mine' }]))).toBe(4550);
  });

  it('uses a voice that is on the phone when the one from the internet fails', async () => {
    voices = [
      { lang: 'en-US', name: 'Google US English', localService: false },
      { lang: 'en-US', name: 'Microsoft David', localService: true },
    ];
    speak = (words) => {
      if (words.voice?.localService) speaks(words);
      else setTimeout(() => words.onerror?.({ error: 'network' } as never), 10);
    };
    const coach = await makeVoice();
    await time(coach.say(HOLD));
    await time(coach.say(HOLD));
    expect(made.at(-1)?.voice?.name).toBe('Microsoft David');
  });

  it('leaves time to read the line when nothing can be heard', async () => {
    voices = [{ lang: 'fr-FR', name: 'Thomas', localService: true }];
    audio = 'refuses';
    const coach = await makeVoice();
    expect(await time(coach.say([{ say: 'phrase', id: 'safety' }]))).toBeGreaterThan(3000);
  });

  it('tells the browser that a clip is an mp3', async () => {
    manner.language = 'ml';
    const answer = async () => new Response('sound', { headers: { 'Content-Type': 'audio/mpeg' } });
    vi.stubGlobal('fetch', answer);
    vi.stubGlobal('caches', undefined);
    const coach = await makeVoice();
    await time(coach.say(HOLD));
    expect(blobs[0]?.type).toBe('audio/mpeg');
  });

  describe('a broken place for files', () => {
    const fetched = vi.fn();
    async function clip(store: object) {
      vi.stubGlobal('caches', { open: async () => store });
      vi.stubGlobal('fetch', fetched);
      fetched.mockImplementation(
        async () => new Response('sound', { headers: { 'Content-Type': 'audio/mpeg' } }),
      );
      const { fixedClip } = await import('../voice/clips');
      let bytes = 0;
      void fixedClip('പിടിക്കൂ').then(
        (sound) => {
          bytes = sound.byteLength;
        },
        () => {},
      );
      await vi.advanceTimersByTimeAsync(1500);
      return bytes;
    }

    it('gives the sound also when keeping it hangs', async () => {
      const store = { match: async () => undefined, put: () => new Promise(() => {}) };
      expect(await clip(store)).toBe(5);
    });

    it('asks the internet when the kept file cannot be read', async () => {
      const broken = { arrayBuffer: () => Promise.reject(new Error('NotReadableError')) };
      const store = { match: async () => broken, put: async () => {} };
      expect(await clip(store)).toBe(5);
    });
  });
});
