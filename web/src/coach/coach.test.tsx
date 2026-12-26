import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Line } from '../engine';

const speaker = vi.hoisted(() => ({
  say: vi.fn(
    (_lines: Line[]) => new Promise<void>((resolve) => setTimeout(resolve, 100)), // on the fake clock
  ),
  silence: vi.fn(),
  unlock: vi.fn(),
}));
vi.mock('../voice', async (original) => ({
  ...(await original<typeof import('../voice')>()),
  createVoice: () => speaker,
  loadFixedClips: vi.fn(),
}));

const MINUTE = 60_000;
let db: typeof import('../db');
let coach: typeof import('.');

/** The app is closed and opened again: nothing is left but what the phone keeps. */
async function openApp() {
  cleanup();
  vi.resetModules();
  db = await import('../db');
  coach = await import('.');
}

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const show = () => renderHook(() => ({ run: coach.useRun(), open: coach.useOpenSession() })).result;
const sessions = async () => {
  const { result } = renderHook(() => db.useSessions());
  await waitFor(() => expect(result.current).toBeDefined());
  return result.current ?? [];
};

/** Presses Start or Continue, and waits for the first step. */
async function press(start: () => void) {
  const screen = show();
  act(start);
  await waitFor(() => expect(screen.current.run?.state.status).toBe('running'));
  return screen;
}

/** Counts until this rep of the first workout has begun its hold. */
async function countTo(screen: ReturnType<typeof show>, rep: number, second = 1) {
  for (let step = 0; step < 2000; step++) {
    const cue = screen.current.run?.cue;
    if (cue?.phase === 'hold' && cue.rep === rep && cue.second === second) return;
    await pass(100);
  }
  throw new Error(`Never came to rep ${rep}`);
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 11, 26, 9));
  await openApp();
  await db.openPhone();
  await db.saveMe({ name: 'Asha' });
  for (const [name, reps] of [
    ['Curl', 10],
    ['Stretch', 2],
  ] as const) {
    const numbers = { reps, hold_seconds: 2, rest_seconds: 1 };
    await db.saveWorkout({ id: `id-${name}`, name, description: '', ...numbers });
  }
});

afterEach(async () => {
  vi.restoreAllMocks();
  act(() => coach.stop());
  await waitFor(async () => expect(await db.loadRun()).toBeNull());
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('starting', () => {
  it('unlocks the voice in the tap itself', async () => {
    const unlocked: number[] = [];
    await press(() => {
      coach.startSession();
      unlocked.push(speaker.unlock.mock.calls.length);
    });
    expect(unlocked).toEqual([1]);
  });

  it('makes one session of a double tap', async () => {
    const screen = show();
    act(() => {
      coach.startSession();
      coach.startSession();
    });
    await waitFor(() => expect(screen.current.run).not.toBeNull());
    act(() => coach.startSession());
    await pass(50);
    const intros = speaker.say.mock.calls.filter(([lines]) => lines[0]?.say === 'person');
    expect(intros).toHaveLength(1);
    expect(speaker.unlock).toHaveBeenCalledTimes(1);
  });

  it('shows the step, the words and the time left', async () => {
    speaker.say.mockReturnValueOnce(new Promise(() => {})); // still speaking
    const screen = await press(coach.startSession);
    expect(screen.current.run).toMatchObject({
      cue: { phase: 'intro', item: 0 },
      items: [{ name: 'Curl' }, { name: 'Stretch' }],
      spoken: expect.stringMatching(/^Asha\. Stop if .* physiotherapist\. Workout 1\. Curl$/),
    });
    expect(screen.current.run?.seconds_left).toBeGreaterThan(90);
  });

  it('does nothing with an empty list', async () => {
    await db.deleteWorkout('id-Curl');
    await db.deleteWorkout('id-Stretch');
    const screen = show();
    act(() => coach.startSession());
    await pass(500);
    expect(screen.current.run).toBeNull();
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
    expect(await db.hasSessions()).toBe(true);
  }, 20_000);

  it('saves a stopped one with what was done, and keeps it for the last screen', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    act(() => coach.stop());
    expect(screen.current.run?.state).toMatchObject({ status: 'stopped', done: [2, 0] });
    expect(await sessions()).toMatchObject([{ status: 'stopped', done: 2, target: 12 }]);
  });

  it('saves nothing when not one rep was finished', async () => {
    await press(coach.startSession);
    act(() => coach.stop());
    await pass(100);
    expect(await sessions()).toEqual([]);
    expect(await db.loadRun()).toBeNull();
  });
});

describe('a session that was left', () => {
  it('comes back at rep 7 when the app was closed in rep 7', async () => {
    await countTo(await press(coach.startSession), 7, 2);
    await openApp();
    const screen = show();
    await waitFor(() => expect(screen.current.open).toEqual({ name: 'Curl', done: 6, target: 10 }));

    act(() => coach.continueSession());
    await waitFor(() => expect(screen.current.run?.cue).toMatchObject({ phase: 'ready', rep: 7 }));
    expect(screen.current.run?.state.done).toEqual([6, 0]);
    act(() => coach.stop());
    expect(await sessions()).toHaveLength(1);
  });

  it('goes on in the same app after a pause, from the start of the rep', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3, 2);
    act(() => coach.pause());
    await waitFor(() => expect(screen.current.open).toEqual({ name: 'Curl', done: 2, target: 10 }));
    act(() => coach.continueSession());
    await waitFor(() => expect(screen.current.run?.cue).toMatchObject({ phase: 'ready', rep: 3 }));
  });

  it('does not rest again after the last rep: the next workout begins', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 2);
    act(() => coach.skip());
    await openApp();
    const again = show();
    await waitFor(() =>
      expect(again.current.open).toEqual({ name: 'Stretch', done: 0, target: 2 }),
    );
    act(() => coach.continueSession());
    await waitFor(() => expect(again.current.run?.cue).toMatchObject({ phase: 'intro', item: 1 }));
    expect(again.current.run?.state.done).toEqual([1, 0]);
  });

  it('is saved as stopped by Start again', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    act(() => coach.pause());
    act(() => coach.startSession());
    expect(screen.current.run).toBeNull(); // never the old one, not even for a moment
    await waitFor(() => expect(screen.current.run?.cue.phase).toBe('intro'));
    expect(screen.current.run?.state.done).toEqual([0, 0]);
    expect(await sessions()).toMatchObject([{ status: 'stopped', done: 2 }]);
  });

  it('is a new session after an hour, and the old one keeps its own time', async () => {
    await countTo(await press(coach.startSession), 3);
    vi.setSystemTime(Date.now() + 61 * MINUTE);
    await openApp();
    const screen = show();
    await waitFor(async () => expect(await db.hasSessions()).toBe(true));
    expect(screen.current.open).toBeNull();
    const [old] = await sessions();
    expect(old).toMatchObject({ status: 'stopped', done: 2 });
    expect(new Date(old?.started_at ?? '').getHours()).toBe(9);
  });

  it('is a new session after an hour, also when the app stayed open', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    act(() => coach.pause());
    vi.setSystemTime(Date.now() + 61 * MINUTE);
    act(() => coach.resume());
    await waitFor(() => expect(screen.current.run?.cue.phase).toBe('intro'));
    expect(screen.current.run?.state.done).toEqual([0, 0]);
    expect(await sessions()).toMatchObject([{ status: 'stopped', done: 2 }]);
  });

  it('is gone when somebody else uses the phone now', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    act(() => coach.pause());
    await waitFor(async () => expect((await db.loadRun())?.done).toEqual([2, 0]));
    await db.saveRun(null);
    const workouts = show();
    await waitFor(() => expect(workouts.current.open).toBeNull());
    expect(workouts.current.run).toBeNull();
    expect(await sessions()).toEqual([]);
  });
});

describe('the phone', () => {
  const front = () => act(() => void document.dispatchEvent(new Event('visibilitychange')));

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
    await press(coach.startSession);
    await pass(2000);
    expect(request).toHaveBeenCalledTimes(1);
    request.mockImplementation(async () => ({ released: true, release }));
    act(() => coach.pause());
    await pass(10);
    expect(release).toHaveBeenCalledTimes(1);
    act(() => coach.resume());
    await pass(10);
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

it('knows how long the list takes', async () => {
  const { result } = renderHook(() => coach.useListMinutes());
  expect(result.current).toBe(0);
  await waitFor(() => expect(result.current).toBe(2));
});

it('says and shows ready-made workouts in the user’s language', async () => {
  await db.saveMe({ language: 'ml' });
  await db.deleteWorkout('id-Curl');
  await db.deleteWorkout('id-Stretch');
  const ready = db.READY[0] as (typeof db.READY)[number];
  await db.addReady([ready.id]);
  const screen = await press(coach.startSession);
  await waitFor(() => expect(screen.current.run?.items[0]?.name).toBe(ready.name_ml));
  expect(screen.current.run?.spoken).toContain(ready.description_ml);
  await db.saveMe({ language: 'en' });
  await waitFor(() => expect(screen.current.run?.items[0]?.name).toBe(ready.name));
});
