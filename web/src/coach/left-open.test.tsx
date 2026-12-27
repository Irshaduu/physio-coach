import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  coach,
  countTo,
  db,
  emptyPhone,
  front,
  killApp,
  MINUTE,
  openTab,
  pass,
  press,
  sessions,
  show,
} from './test-phone';

/** Where a session was left: "Curl, 6 of 10". */
const left = (name: string, done: number, target: number) => ({
  ...{ workout_id: `id-${name}`, name },
  ...{ done, target },
});

describe('a session that was left', () => {
  it('comes back at rep 7 when the app was closed in rep 7', async () => {
    await countTo(await press(coach.startSession), 7, 2);
    await killApp();
    await openTab();
    const screen = show();
    await waitFor(() => expect(screen.current.open).toEqual(left('Curl', 6, 10)));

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
    await waitFor(() => expect(screen.current.open).toEqual(left('Curl', 2, 10)));
    act(() => coach.continueSession());
    await waitFor(() => expect(screen.current.run?.cue).toMatchObject({ phase: 'ready', rep: 3 }));
  });

  it('does not rest again after the last rep: the next workout begins', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 2);
    act(() => coach.skip());
    await killApp();
    await openTab();
    const again = show();
    await waitFor(() => expect(again.current.open).toEqual(left('Stretch', 0, 2)));
    act(() => coach.continueSession());
    await waitFor(() => expect(again.current.run?.cue).toMatchObject({ phase: 'intro', item: 1 }));
    expect(again.current.run?.state.done).toEqual([1, 0]);
  });

  it('of the first version still rests for a minute, as it began', async () => {
    await countTo(await press(coach.startSession), 9, 2);
    await killApp();
    const run = await db.loadRun();
    if (!run) throw new Error('Nothing was kept');
    const { break_seconds: _, ...old } = run; // nobody could choose it then
    await db.saveRun(old);
    await openTab();
    const screen = show();
    await waitFor(() => expect(screen.current.open).toEqual(left('Curl', 8, 10)));
    act(() => coach.continueSession());
    await waitFor(() => expect(screen.current.run?.cue).toMatchObject({ phase: 'ready', rep: 9 }));
    for (let step = 0; step < 300 && screen.current.run?.cue.phase !== 'break'; step++) {
      await pass(100);
    }
    expect(screen.current.run?.cue).toMatchObject({ phase: 'break', of: 60 });
  });

  it('is saved as stopped by "Start from the beginning"', async () => {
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
    await killApp();
    vi.setSystemTime(Date.now() + 61 * MINUTE);
    await openTab();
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
    await emptyPhone();
    const workouts = show();
    await waitFor(() => expect(workouts.current.open).toBeNull());
    expect(workouts.current.run).toBeNull();
    expect(await sessions()).toEqual([]);
  });
});

describe('a session that is paused', () => {
  it('stays, with its reps, when the phone could not save it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const screen = await press(coach.startSession);
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('no room', 'QuotaExceededError');
    });
    await countTo(screen, 3);
    act(() => coach.pause());
    front();
    await pass(300);
    expect(screen.current.run?.state).toMatchObject({ status: 'paused', done: [2, 0] });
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

  it('is closed after an hour, also by Skip', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    act(() => coach.pause());
    vi.setSystemTime(Date.now() + 61 * MINUTE);
    act(() => coach.skip());
    expect(screen.current.run?.state.status).toBe('stopped');
    expect(await sessions()).toMatchObject([{ status: 'stopped', done: 2 }]);
  });
});

it('is closed by Start in a second tab, which keeps the reps done until then', async () => {
  const screen = await press(coach.startSession);
  await countTo(screen, 3);
  await openTab(); // from here on `coach` is the second one
  await press(coach.startSession);
  act(() => coach.stop());
  for (let second = 0; second < 180; second++) await pass(1000);
  expect(screen.current.run?.state).toMatchObject({ status: 'finished', done: [10, 2] });
  expect(await sessions()).toMatchObject([{ status: 'stopped', done: 2 }]);
}, 20_000);
