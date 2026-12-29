import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { OpenSession } from '.';
import {
  coach,
  countTo,
  db,
  emptyPhone,
  end,
  front,
  killApp,
  MINUTE,
  openTab,
  pass,
  press,
  sessions,
  show,
} from './test-phone';

/** Where a session waits: "Curl 6 of 10". */
function left({ open }: { open: OpenSession | null | undefined }) {
  if (!open) return open;
  const { items, done, cue } = open;
  return `${items[cue.item]?.name} ${done[cue.item]} of ${items[cue.item]?.reps}`;
}

describe('a session that was left', () => {
  it('comes back at rep 7 when the app was closed in rep 7', async () => {
    await countTo(await press(coach.startSession), 7, 2);
    await killApp();
    await openTab();
    const screen = show();
    await waitFor(() => expect(left(screen.current)).toBe('Curl 6 of 10'));

    act(() => void coach.continueSession());
    await waitFor(() => expect(screen.current.run?.cue).toMatchObject({ phase: 'ready', rep: 7 }));
    expect(screen.current.run?.state.done).toEqual([6, 0]);
    act(end);
    expect(await sessions()).toHaveLength(1);
  });

  it('goes on in the same app after a pause, from the start of the rep', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3, 2);
    act(coach.pause);
    await waitFor(() => expect(left(screen.current)).toBe('Curl 2 of 10'));
    act(() => void coach.continueSession());
    await waitFor(() => expect(screen.current.run?.cue).toMatchObject({ phase: 'ready', rep: 3 }));
  });

  it('does not rest again after the last rep: the next workout begins', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 2);
    act(() => coach.skip());
    await killApp();
    await openTab();
    const again = show();
    await waitFor(() => expect(left(again.current)).toBe('Stretch 0 of 2'));
    act(() => void coach.continueSession());
    await waitFor(() => expect(again.current.run?.cue).toMatchObject({ phase: 'intro', item: 1 }));
    expect(again.current.run?.state.done).toEqual([1, 0]);
  });

  it('goes on with the plan as it is by then', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3, 2);
    act(coach.pause);
    const numbers = { reps: 4, hold_seconds: 1, rest_seconds: 0 };
    await db.saveWorkout({ id: 'id-Curl', name: 'Curl', description: '', ...numbers });
    await db.deleteWorkout('id-Stretch');
    await db.saveWorkout({ id: 'id-New', name: 'New', description: '', ...numbers });
    await waitFor(() => expect(left(screen.current)).toBe('Curl 2 of 4'));
    const names = () => screen.current.open?.items.map(({ name }) => name);
    await waitFor(() => expect(names()).toEqual(['Curl', 'New']));
    act(() => void coach.continueSession());
    await waitFor(() => expect(screen.current.run?.cue).toMatchObject({ phase: 'ready', rep: 3 }));
    for (let second = 0; second < 60; second++) await pass(1000);
    expect(screen.current.run?.state).toMatchObject({ status: 'finished', done: [4, 4] });
    expect(await sessions()).toMatchObject([{ status: 'finished', done: 8, target: 8 }]);
  });

  it('goes on with the next exercise by Skip, which can be taken back', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3, 2);
    act(coach.pause);
    act(() => void coach.continueSession(true));
    await waitFor(() => expect(screen.current.run?.cue).toMatchObject({ phase: 'intro', item: 1 }));
    expect(screen.current.run?.state).toMatchObject({ done: [2, 0], can_go_back: true });
    act(coach.goBack);
    expect(screen.current.run?.cue).toMatchObject({ phase: 'ready', item: 0, rep: 3 });
  });

  it('is gone when nothing was done and the plan is empty by then', async () => {
    const screen = await press(coach.startSession);
    act(coach.pause);
    await waitFor(() => expect(left(screen.current)).toBe('Curl 0 of 10'));
    await db.deleteWorkout('id-Curl');
    await db.deleteWorkout('id-Stretch');
    await waitFor(() => expect(screen.current.open).toBeNull());
  });

  it('is saved as stopped when somebody starts a new one', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    act(coach.pause);
    act(() => void coach.startSession());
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
    await waitFor(async () => expect(await db.countSessions()).toBe(1));
    expect(screen.current.open).toBeNull();
    const [old] = await sessions();
    expect(old).toMatchObject({ status: 'stopped', done: 2 });
    expect(new Date(old?.started_at ?? '').getHours()).toBe(9);
  });

  it('is a new session after an hour, also when the app stayed open', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    act(coach.pause);
    vi.setSystemTime(Date.now() + 61 * MINUTE);
    act(() => void coach.continueSession());
    await waitFor(() => expect(screen.current.run?.cue.phase).toBe('intro'));
    expect(screen.current.run?.state.done).toEqual([0, 0]);
    expect(await sessions()).toMatchObject([{ status: 'stopped', done: 2 }]);
  });

  it('is gone when somebody else uses the phone now', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    act(coach.pause);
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
    act(coach.pause);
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

  it('is closed after an hour, also by Skip, which then begins a new one', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    act(coach.pause);
    vi.setSystemTime(Date.now() + 61 * MINUTE);
    act(() => void coach.continueSession(true));
    await waitFor(() =>
      expect(screen.current.run?.state).toMatchObject({ index: 0, done: [0, 0] }),
    );
    expect(await sessions()).toMatchObject([{ status: 'stopped', done: 2 }]);
  });
});

it('goes on from what a second tab has done meanwhile', async () => {
  const first = await press(coach.startSession);
  const one = coach;
  await countTo(first, 3);
  act(one.pause);
  await openTab(); // from here on `coach` is the second one
  const second = show();
  await waitFor(() => expect(left(second.current)).toBe('Curl 2 of 10'));
  act(() => void coach.continueSession());
  await waitFor(() => expect(second.current.run?.state.status).toBe('running'));
  await countTo(second, 8);
  act(coach.pause);
  await pass(100);
  front();
  await waitFor(() => expect(left(first.current)).toBe('Curl 7 of 10'));
  act(() => void one.continueSession());
  await waitFor(() => expect(first.current.run?.cue).toMatchObject({ phase: 'ready', rep: 8 }));
  act(() => {
    one.pause();
    one.stop();
  });
  expect(await sessions()).toMatchObject([{ status: 'stopped', done: 7 }]);
}, 20_000);

it('is closed by Start in a second tab, which keeps the reps done until then', async () => {
  const screen = await press(coach.startSession);
  await countTo(screen, 3);
  await openTab(); // from here on `coach` is the second one
  await press(coach.startSession);
  act(end);
  for (let second = 0; second < 180; second++) await pass(1000);
  expect(screen.current.run?.state).toMatchObject({ status: 'finished', done: [10, 2] });
  expect(await sessions()).toMatchObject([{ status: 'stopped', done: 2 }]);
}, 20_000);
