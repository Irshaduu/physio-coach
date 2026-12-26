import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as db from '../db';
import type { Line } from '../engine';
import * as clips from './clips';
import { createVoice, type Manner, wholeText } from './index';
import { lines } from './lines';

vi.mock('./clips', { spy: true });
vi.mock('../db', { spy: true });

const HOLD: Line[] = [{ say: 'phrase', id: 'hold' }];
const REP: Line[] = [
  { say: 'phrase', id: 'rep' },
  { say: 'number', n: 3 },
];
const NAME: Line[] = [{ say: 'name', workout_id: 'mine' }];

/** The one <audio> element. Its behaviour is set by each test. */
class FakeAudio {
  static made: FakeAudio[] = [];
  static works: 'plays' | 'refuses' | 'hangs' = 'plays';
  static seconds = 0.8;
  duration = FakeAudio.seconds;
  src = '';
  playbackRate = 1;
  defaultPlaybackRate = 1;
  played: string[] = [];
  onloadedmetadata: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  timer: ReturnType<typeof setTimeout> | undefined;
  constructor() {
    FakeAudio.made.push(this);
  }
  async play() {
    clearTimeout(this.timer); // a new address ends the old sound
    if (FakeAudio.works === 'refuses') throw new Error('NotAllowedError');
    if (FakeAudio.works === 'hangs') return;
    this.played.push(sounds.get(this.src) ?? '');
    this.duration = FakeAudio.seconds;
    this.onloadedmetadata?.();
    const ms = (this.duration / this.playbackRate) * 1000;
    this.timer = setTimeout(() => this.onended?.(), ms);
  }
  pause() {
    clearTimeout(this.timer);
  }
}

/** The phone's own voice. */
const speech = {
  works: 'speaks' as 'speaks' | 'fails' | 'hangs',
  names: ['en-GB', 'ml-IN'],
  said: [] as SpeechSynthesisUtterance[],
  speaking: false,
  pending: false,
  getVoices: () => speech.names.map((lang) => ({ lang, name: `voice ${lang}` })),
  speak(words: SpeechSynthesisUtterance) {
    if (!words.text) return;
    speech.said.push(words);
    if (speech.works === 'hangs') return;
    if (speech.works === 'fails') return void setTimeout(() => words.onerror?.({} as never), 10);
    setTimeout(() => words.onstart?.({} as never), 50);
    setTimeout(() => words.onend?.({} as never), 500);
  },
  cancel: vi.fn(),
};

const sounds = new Map<string, string>(); // blob address → what it holds
let manner: Manner;
const voice = () => createVoice(async () => manner);
const player = () => FakeAudio.made[0] as FakeAudio;

/** How long it took until `say` ended. */
async function time(said: Promise<void>): Promise<number> {
  const start = Date.now();
  let end = -1;
  void said.then(() => {
    end = Date.now() - start;
  });
  await vi.advanceTimersByTimeAsync(60_000);
  return end;
}

beforeEach(() => {
  vi.useFakeTimers();
  sounds.clear();
  let count = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    const address = `blob:${++count}`;
    sounds.set(address, (blob as Blob).type || 'clip');
    return address;
  });
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('speechSynthesis', speech);
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(public text: string) {}
    },
  );
  FakeAudio.works = 'plays';
  FakeAudio.seconds = 0.8;
  if (FakeAudio.made[0]) player().played = [];
  speech.works = 'speaks';
  speech.names = ['en-GB', 'ml-IN'];
  speech.said = [];
  vi.spyOn(clips, 'fixedClip').mockImplementation(async () => new ArrayBuffer(8));
  vi.spyOn(db, 'readClip').mockImplementation(async () => new ArrayBuffer(8));
  const mine = { name: 'Curl', description: '', body_part: null };
  manner = {
    language: 'en',
    voice: null,
    speed: 1,
    person: 'Asha',
    items: [{ workout_id: 'mine', ...mine, reps: 1, hold_seconds: 1, rest_seconds: 0 }],
  };
  voice().unlock();
  if (FakeAudio.made[0]) player().played = [];
  speech.cancel.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('English', () => {
  it('is spoken by the phone, all pieces as one text', async () => {
    expect(await time(voice().say(REP))).toBe(500);
    expect(speech.said.map((words) => words.text)).toEqual(['Rep 3']);
  });

  it('uses the chosen voice and speed, read again at every line', async () => {
    speech.names = ['en-GB', 'en-IN'];
    const coach = voice();
    await time(coach.say(HOLD));
    manner = { ...manner, voice: 'voice en-IN', speed: 1.5 };
    await time(coach.say(HOLD));
    expect(speech.said.map((words) => [words.voice?.name, words.rate])).toEqual([
      ['voice en-GB', 1],
      ['voice en-IN', 1.5],
    ]);
  });

  it('is a tone when the voice fails', async () => {
    speech.works = 'fails';
    expect(await time(voice().say(HOLD))).toBe(10 + 800);
    expect(player().played).toEqual(['audio/wav']);
  });

  it('is a tone when the phone has no voice at all', async () => {
    vi.stubGlobal('speechSynthesis', undefined);
    expect(await time(voice().say(HOLD))).toBe(800);
    speech.names = ['fr-FR'];
    vi.stubGlobal('speechSynthesis', speech);
    expect(await time(voice().say(HOLD))).toBe(800);
    expect(player().played).toHaveLength(2);
  });

  it('does not wait long for a voice that never answers, and only once', async () => {
    speech.works = 'hangs';
    const coach = voice();
    expect(await time(coach.say(HOLD))).toBe(400 + 2000 + 800); // one word, two seconds, a tone
    expect(await time(coach.say(HOLD))).toBe(800);
    coach.unlock(); // the next tap tries it again
    speech.works = 'speaks';
    expect(await time(coach.say(HOLD))).toBe(500);
  });
});

describe('Malayalam', () => {
  beforeEach(() => {
    manner = { ...manner, language: 'ml' };
  });

  it('plays one clip after the other through one element, faster when asked', async () => {
    const coach = voice();
    expect(await time(coach.say(REP))).toBe(1600);
    manner = { ...manner, speed: 2 };
    expect(await time(coach.say(REP))).toBe(800);
    expect(vi.mocked(clips.fixedClip).mock.calls.map(([text]) => text)).toEqual([
      lines.rep.ml,
      '3',
      lines.rep.ml,
      '3',
    ]);
    expect(FakeAudio.made).toHaveLength(1);
    expect(speech.said).toEqual([]);
  });

  it('reads the clip of an own workout from the phone', async () => {
    await time(voice().say([{ say: 'person' }, ...NAME]));
    expect(vi.mocked(db.readClip).mock.calls).toEqual([
      ['me', 'person'],
      ['mine', 'name'],
    ]);
    expect(player().played).toHaveLength(2);
  });

  it('falls back to the phone’s Malayalam voice, then to one tone', async () => {
    vi.mocked(db.readClip).mockResolvedValue(null);
    await time(voice().say(NAME));
    expect(speech.said.map((words) => words.text)).toEqual(['Curl']);
    speech.names = ['en-GB'];
    await time(voice().say([{ say: 'person' }, ...NAME]));
    expect(speech.said).toHaveLength(1);
    expect(player().played).toEqual(['audio/wav']);
  });

  it('ends when a clip never loads, never plays, or is refused', async () => {
    speech.names = [];
    vi.mocked(clips.fixedClip).mockReturnValueOnce(new Promise(() => {}));
    expect(await time(voice().say(HOLD))).toBe(1500 + 800);
    vi.mocked(clips.fixedClip).mockRejectedValueOnce(new Error('no internet'));
    expect(await time(voice().say(HOLD))).toBe(800);
    FakeAudio.works = 'hangs';
    expect(await time(voice().say(HOLD))).toBe(3000); // the clip and the tone, 1.5 s each
    FakeAudio.works = 'refuses';
    expect(await time(voice().say(HOLD))).toBe(0);
  });

  it('ends a clip one second after its length at the latest', async () => {
    vi.spyOn(FakeAudio.prototype, 'play').mockImplementation(async function (this: FakeAudio) {
      clearTimeout(this.timer);
      this.duration = 3;
      this.onloadedmetadata?.();
    });
    manner = { ...manner, speed: 1.5 };
    expect(await time(voice().say(HOLD))).toBe(3000);
  });
});

describe('silence', () => {
  it('ends the sound at once, and nothing takes its place', async () => {
    manner = { ...manner, language: 'ml' };
    const coach = voice();
    const said = coach.say([...HOLD, ...REP]);
    await vi.advanceTimersByTimeAsync(100);
    expect(player().played).toHaveLength(1);
    coach.silence();
    expect(await time(said)).toBe(0);
    expect(player().played).toHaveLength(1);
    expect(speech.said).toEqual([]);
  });

  it('also reaches a line that is still loading', async () => {
    manner = { ...manner, language: 'ml' };
    let arrive = (_: ArrayBuffer) => {};
    vi.mocked(clips.fixedClip).mockReturnValueOnce(
      new Promise((resolve) => {
        arrive = resolve;
      }),
    );
    const coach = voice();
    void coach.say(HOLD);
    await vi.advanceTimersByTimeAsync(100);
    const next = coach.say([{ say: 'number', n: 1 }]);
    arrive(new ArrayBuffer(8)); // too late
    await time(next);
    expect(player().played).toHaveLength(1);
  });

  it('stops the phone’s voice, which then answers to nobody', async () => {
    const coach = voice();
    void coach.say(HOLD);
    await vi.advanceTimersByTimeAsync(100);
    speech.speaking = true;
    const next = coach.say(REP);
    speech.speaking = false;
    expect(speech.cancel).toHaveBeenCalled();
    expect(await time(next)).toBe(500);
    expect(player().played).toEqual([]);
  });
});

it('says and shows whole lines', () => {
  const whole = (say: Line[], change: Partial<Manner> = {}) =>
    wholeText(say, { ...manner, ...change });
  const intro: Line[] = [
    { say: 'person' },
    { say: 'phrase', id: 'workout' },
    { say: 'number', n: 2 },
    ...NAME,
  ];
  expect(whole(intro)).toBe('Asha. Workout 2. Curl');
  expect(whole(intro, { person: '' })).toBe('Workout 2. Curl');
  expect(whole([{ say: 'phrase', id: 'rest' }, { say: 'phrase', id: 'next_up' }, ...NAME])).toBe(
    'Rest for a minute. Next up: Curl',
  );
  const ready = db.READY[0] as (typeof db.READY)[number];
  const quad: Line[] = [{ say: 'name', workout_id: ready.id }];
  expect(whole(quad, { language: 'ml' })).toBe(ready.name_ml);
});
