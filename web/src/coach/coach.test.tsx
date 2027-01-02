import { act, renderHook, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { coach as english } from '../text/en/coach';
import { words as malayalam } from '../text/ml';
import {
  coach,
  countTo,
  db,
  end,
  front,
  MINUTE,
  openTab,
  pass,
  press,
  said,
  sessions,
  show,
  speaker,
} from './test-phone';

const { lines } = english;

describe('starting', () => {
  it('unlocks the voice in the tap itself', async () => {
    const unlocked: number[] = [];
    await press(() => {
      coach.startSession();
      unlocked.push(speaker.unlock.mock.calls.length);
    });
    expect(unlocked).toEqual([1]);
  });

  it('makes one session of a double tap, and answers both when it is there', async () => {
    const screen = show();
    const running: unknown[] = [];
    act(() => {
      for (const _ of [1, 2]) {
        void coach.startSession().then(() => running.push(screen.current.run?.state.status));
      }
    });
    await waitFor(() => expect(running).toEqual(['running', 'running']));
    act(() => void coach.startSession());
    await pass(50);
    expect((await said()).filter((text) => text.includes(lines.safety))).toHaveLength(1);
    expect(speaker.unlock).toHaveBeenCalledTimes(1);
  });

  it('shows the step and the time left', async () => {
    const screen = await press(coach.startSession);
    expect(screen.current.run).toMatchObject({
      cue: { phase: 'intro', item: 0 },
      items: [{ name: 'Curl' }, { name: 'Stretch' }],
    });
    expect(screen.current.run?.seconds_left).toBeGreaterThan(90);
  });

  it('does nothing with an empty list', async () => {
    await db.deleteWorkout('id-Curl');
    await db.deleteWorkout('id-Stretch');
    const screen = show();
    act(() => void coach.startSession());
    await pass(500);
    expect(screen.current.run).toBeNull();
  });
});

describe('leaving the screen', () => {
  it('pauses', async () => {
    const { unmount } = renderHook(() => coach.useRun());
    act(() => void coach.startSession());
    await waitFor(() => expect(speaker.say).toHaveBeenCalled());
    unmount();
    const home = renderHook(() => coach.useOpenSession()).result;
    await waitFor(() =>
      expect(home.current).toMatchObject({
        items: [{ name: 'Curl' }, { name: 'Stretch' }],
        ...{ done: [0, 0], cue: { phase: 'intro', item: 0 }, away: false },
      }),
    );
    const said = speaker.say.mock.calls.length;
    await pass(2000);
    expect(speaker.say).toHaveBeenCalledTimes(said);
  });

  it('also while it was starting', async () => {
    const screen = show();
    act(() => {
      void coach.startSession();
      coach.pause(); // back, before the list was read
    });
    await waitFor(() => expect(screen.current.run?.state.status).toBe('paused'));
  });

  it('is not what React does when it checks a new screen twice', async () => {
    act(() => void coach.startSession());
    const { result } = renderHook(() => coach.useRun(), { wrapper: StrictMode });
    await waitFor(() => expect(result.current?.state.status).toBe('running'));
    await pass(300);
    expect(result.current?.state.status).toBe('running');
  });
});

describe('to the end', () => {
  it('saves the session once, with every rep', async () => {
    const screen = await press(coach.startSession);
    for (let second = 0; second < 180; second++) await pass(1000);
    expect(screen.current.run?.state).toMatchObject({ status: 'finished', done: [10, 2] });
    expect(screen.current.open).toBeNull();
    expect(await sessions()).toMatchObject([
      { status: 'finished', done: 12, target: 12, daily_goal: 1 },
    ]);
    expect(await db.loadRun()).toBeNull();
    expect(await db.countSessions()).toBe(1);
  }, 20_000);

  it('saves a stopped one with what was done', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    act(end);
    expect(await sessions()).toMatchObject([{ status: 'stopped', done: 2, target: 12 }]);
    await waitFor(() => expect(screen.current.open).toBeNull());
  });

  it('measures a stopped one by the plan as it is now', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    act(coach.pause);
    await db.deleteWorkout('id-Stretch');
    act(coach.stop);
    expect(await sessions()).toMatchObject([{ status: 'stopped', done: 2, target: 10 }]);
  });

  it('saves nothing when not one rep was finished', async () => {
    await press(coach.startSession);
    act(end);
    await pass(100);
    expect(await sessions()).toEqual([]);
    expect(await db.loadRun()).toBeNull();
  });
});

describe('the phone', () => {
  it('pauses when it had stopped the app', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 1);
    vi.setSystemTime(Date.now() + 10_000);
    await pass(1000);
    expect(screen.current.run?.state).toMatchObject({ status: 'paused', away: true });
  });

  it('ends the session when it had stopped the app for more than an hour', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    vi.setSystemTime(Date.now() + 61 * MINUTE);
    front();
    await waitFor(() => expect(screen.current.run?.state.status).toBe('stopped'));
    const [old] = await sessions();
    expect(old).toMatchObject({ status: 'stopped', done: 2 });
  });

  it('keeps the screen on while counting, and asks again when the app comes back', async () => {
    const release = vi.fn(async () => {});
    const request = vi.fn(async () => ({ released: false, release }));
    vi.stubGlobal('navigator', Object.assign(navigator, { wakeLock: { request } }));
    const screen = await press(coach.startSession);
    await pass(2000);
    expect(request).toHaveBeenCalledTimes(1);
    request.mockImplementation(async () => ({ released: true, release }));
    act(() => coach.pause());
    await pass(10);
    expect(release).toHaveBeenCalledTimes(1);
    act(() => void coach.continueSession());
    await waitFor(() => expect(screen.current.run?.state.status).toBe('running'));
    front(); // the phone had let go of it
    expect(request).toHaveBeenCalledTimes(3);
    Reflect.deleteProperty(navigator, 'wakeLock');
    vi.unstubAllGlobals();
  });

  it('counts on when nothing can be saved', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const screen = await press(coach.startSession);
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('no room', 'QuotaExceededError');
    });
    await countTo(screen, 3);
    expect(screen.current.run?.state.done).toEqual([2, 0]);
    expect(log).toHaveBeenCalled();
  });
});

describe('what somebody has chosen', () => {
  const small = { description: '', reps: 2, hold_seconds: 1, rest_seconds: 0 };
  const curl = { ...small, id: 'id-Curl', name: 'Curl' };
  /** Goes on until the coach is in this phase, and gives back its first step. */
  const until = async (screen: ReturnType<typeof show>, phase: string) => {
    for (let step = 0; step < 600; step++) {
      const cue = screen.current.run?.cue;
      if (cue?.phase === phase) return cue;
      await pass(100);
    }
    throw new Error(`Never came to ${phase}`);
  };

  it('both sides: all times with one, then all with the other, and both count', async () => {
    await db.saveWorkout({ ...curl, both_sides: true });
    const screen = await press(coach.startSession);
    expect(await until(screen, 'switch')).toMatchObject({ item: 0, side: 2, done: 2 });
    expect((await said()).at(-1)).toBe(lines.other_side);
    act(() => coach.pause());
    await waitFor(() =>
      expect(screen.current.open).toMatchObject({ done: [2, 0], cue: { side: 2 } }),
    );
    act(() => void coach.continueSession());
    await until(screen, 'done');
    expect(await sessions()).toMatchObject([{ status: 'finished', done: 6, target: 6 }]);
  });

  it('Malayalam in the middle of a session: the coach goes on in it, and its sounds are fetched', async () => {
    const { loadSounds } = await import('../voice');
    renderHook(() => coach.useVoice());
    const screen = await press(coach.startSession);
    await pass(2000);
    expect(vi.mocked(loadSounds).mock.lastCall).toMatchObject(['en', [{ name: 'Curl' }, {}]]);
    vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 2000);
    await act(() => db.saveMe({ language: 'ml' }));
    await waitFor(() => expect(speaker.words().language).toBe('ml'));
    await pass(10); // at once: the next word is a moment away
    expect(vi.mocked(loadSounds).mock.lastCall).toMatchObject(['ml', [{ name: 'Curl' }, {}]]);
    expect(screen.current.run?.state.status).toBe('running');
    await until(screen, 'relax');
    expect((await said()).at(-1)).toBe(malayalam.coach.lines.relax);
  });

  it('its sounds come after the first screen, also when the app or its words took long to come', async () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(9000);
    await openTab();
    now.mockReturnValue(12_000); // the words of this language are there, and the screen with them
    const { loadSounds } = await import('../voice');
    const { result } = renderHook(() => {
      coach.useVoice();
      return db.useList();
    });
    await waitFor(() => expect(result.current).toHaveLength(2));
    await pass(1000);
    expect(loadSounds).not.toHaveBeenCalled();
    await pass(1000);
    expect(loadSounds).toHaveBeenCalledTimes(1);
  });

  it('its sounds are fetched again until all of them are there, and at once with internet', async () => {
    const { loadSounds } = await import('../voice');
    const load = vi.mocked(loadSounds).mockResolvedValue(false);
    const { result, unmount } = renderHook(() => {
      coach.useVoice();
      return db.useList();
    });
    await waitFor(() => expect(result.current).toHaveLength(2));
    await pass(2000);
    expect(load).toHaveBeenCalledTimes(1);
    await pass(10_000);
    expect(load).toHaveBeenCalledTimes(2);
    act(() => void window.dispatchEvent(new Event('online')));
    expect(load).toHaveBeenCalledTimes(3);
    load.mockResolvedValue(true);
    await pass(10_000);
    expect(load).toHaveBeenCalledTimes(4);
    await pass(60_000); // all is there: nothing runs any more
    expect(load).toHaveBeenCalledTimes(4);
    unmount();
    act(() => void window.dispatchEvent(new Event('online')));
    expect(load).toHaveBeenCalledTimes(4);
  });

  it('the rest between two exercises, also when it is changed in a pause', async () => {
    await db.saveWorkout(curl);
    const screen = await press(coach.startSession);
    await countTo(screen, 2);
    act(coach.pause);
    await db.saveSettings({ break_seconds: 15 });
    act(() => void coach.continueSession());
    expect(await until(screen, 'break')).toMatchObject({ item: 1, of: 15 });
  });

  it('an exercise that moves, which the coach does not tell to hold', async () => {
    const pump = db.READY.find(({ photo_url }) => photo_url?.includes('ankle-pump'));
    const id = pump?.id as string;
    await db.addReady([id], new Map([[id, { ...small, both_sides: false }]]));
    await db.moveWorkout(pump?.id as string, -1);
    await db.moveWorkout(pump?.id as string, -1);
    const screen = await press(coach.startSession);
    expect(await until(screen, 'hold')).toMatchObject({
      say: [{ say: 'phrase', phrase: 'go' }],
    });
    expect(screen.current.run?.items[0]).toMatchObject({ name: pump?.name, moves: 'back' });
  });
});

it('knows how long the list takes, with its rests', async () => {
  const { result } = renderHook(() => coach.useListMinutes(db.useList()));
  expect(result.current).toBe(0);
  await waitFor(() => expect(result.current).toBe(2));
  for (const name of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']) {
    const numbers = { reps: 1, hold_seconds: 1, rest_seconds: 0 };
    await db.saveWorkout({ id: name, name, description: '', ...numbers });
  }
  await db.saveSettings({ break_seconds: 15 });
  await waitFor(() => expect(result.current).toBeLessThan(6));
  await db.saveSettings({ break_seconds: 60 }); // nine rests, so almost seven minutes more
  await waitFor(() => expect(result.current).toBeGreaterThan(9));
});

it('says and shows ready-made exercises in the user’s language', async () => {
  await db.saveMe({ language: 'ml' });
  await db.deleteWorkout('id-Curl');
  await db.deleteWorkout('id-Stretch');
  const ready = db.READY[0] as (typeof db.READY)[number];
  const words = Object.values(malayalam.library.exercises)[0];
  await db.addReady([ready.id]);
  renderHook(() => coach.useVoice());
  const screen = await press(coach.startSession);
  await waitFor(() => expect(screen.current.run?.items[0]?.name).toBe(words?.name));
  await waitFor(async () => expect((await said())[1]).toContain(words?.description));
  await act(() => db.saveMe({ language: 'en' }));
  await waitFor(() => expect(screen.current.run?.items[0]?.name).toBe(ready.name));
});

describe('kind words', () => {
  it('begin every session: the coach introduces herself once, and then says hello', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 2);
    act(end);
    await pass(100);
    await press(coach.startSession);
    const starts = (await said()).filter((text) => /Exercise 1|Stop if/.test(text));
    expect(starts).toEqual([
      `${lines.introduction} ${lines.safety}`,
      `Exercise 1. ${lines.own}`,
      `Hi, Jessie here. Let's begin. Exercise 1. ${lines.own}`,
    ]);
  });

  it('come after a pause, with time to get ready, but not at the start', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    act(() => coach.pause());
    expect((await said()).filter((text) => text.includes(lines.again))).toEqual([]);
    act(() => void coach.continueSession());
    await waitFor(() => expect(screen.current.run?.cue).toMatchObject({ phase: 'ready', rep: 3 }));
    expect(speaker.say.mock.lastCall?.[0]).toMatchObject([
      { say: 'phrase', phrase: 'again' },
      { say: 'nothing', seconds: 3 },
      { say: 'time', n: 3 },
    ]);
  });

  it('are there for somebody who ends early, but not when nothing was done', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 2);
    act(end);
    expect((await said()).at(-1)).toBe('The rest can wait until next time.');
    await pass(100);
    await press(coach.startSession);
    speaker.say.mockClear();
    act(end);
    await pass(100);
    expect(speaker.say).not.toHaveBeenCalled();
  });
});
