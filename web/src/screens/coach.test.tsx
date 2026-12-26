import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as coach from '../coach';
import { openPhone, saveSession } from '../db';
import type { Cue, Item, RunState } from '../engine';
import { address, open, tap } from './test-tools';

vi.mock('../coach');

const item = (name: string, reps: number): Item => ({
  workout_id: name,
  name,
  description: '',
  body_part: null,
  reps,
  hold_seconds: 10,
  rest_seconds: 5,
});
const HOLD: Cue = {
  phase: 'hold',
  item: 1,
  side: 1,
  rep: 3,
  second: 7,
  of: 10,
  say: [{ say: 'number', n: 7 }],
  wait: 'clock',
  counts: false,
  done: 2,
};
const RUNNING: RunState = {
  status: 'running',
  index: 40,
  done: [20, 2],
  can_go_back: false,
  away: false,
};
const run = (cue: Partial<Cue> = {}, state: Partial<RunState> = {}, spoken = '7', reps = 20) =>
  vi.mocked(coach.useRun).mockReturnValue({
    state: { ...RUNNING, ...state },
    cue: { ...HOLD, ...cue },
    items: [item('Quad sets', reps), item('Wrist curl', reps)],
    spoken,
    seconds_left: 610,
  });

beforeEach(async () => {
  await openPhone();
  vi.mocked(coach.useOpenSession).mockReturnValue(null);
});

describe('during a session', () => {
  it('shows what to do now, and how far it is', () => {
    run();
    open('/go');
    expect(screen.getByRole('heading', { name: 'Wrist curl' })).toBeDefined();
    for (const text of ['7', 'Hold', '3 of 20 times', 'Workout 2 of 2', 'About 11 min left']) {
      expect(screen.getByText(text)).toBeDefined();
    }
  });

  it('names the next workout in the break', () => {
    run({ phase: 'break', rep: 0, second: 42, of: 60, say: [] }, {}, 'Rest for a minute.');
    open('/go');
    expect(screen.getByRole('heading', { name: 'Next: Wrist curl' })).toBeDefined();
    expect(screen.getByText('Rest')).toBeDefined();
    expect(screen.getByText('Rest for a minute.')).toBeDefined();
  });

  it('shows the safety line while it is said', () => {
    run({ phase: 'intro', second: 0, say: [{ say: 'phrase', id: 'safety' }] }, {}, 'Workout 1');
    open('/go');
    expect(screen.getByText(/^Stop if you feel sharp pain/)).toBeDefined();
  });

  it('pauses and goes on', async () => {
    run();
    const first = open('/go');
    await tap('Pause');
    await tap('Pause');
    expect(coach.pause).toHaveBeenCalledOnce();
    first.unmount();
    run({}, { status: 'paused', away: true });
    open('/go');
    expect(screen.getByText('Paused while you were away')).toBeDefined();
    await tap('Continue');
    expect(coach.resume).toHaveBeenCalledOnce();
  });

  it('has no Skip on the last workout, where it would end the session', () => {
    run();
    const last = open('/go');
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
    last.unmount();
    run({ phase: 'break' }); // before the last one
    open('/go');
    expect(screen.getByRole('button', { name: 'Skip' })).toBeDefined();
  });

  it('skips, and offers to go back for a while', async () => {
    run({ item: 0 });
    const first = open('/go');
    expect(screen.queryByRole('button', { name: 'Undo skip' })).toBeNull();
    await tap('Skip');
    await tap('Skip'); // a second tap at once is shaky hands
    expect(coach.skip).toHaveBeenCalledOnce();
    first.unmount();
    run({}, { can_go_back: true });
    open('/go');
    await tap('Undo skip');
    expect(coach.goBack).toHaveBeenCalledOnce();
  });
});

describe('stopping', () => {
  it('pauses first, then asks', async () => {
    run();
    open('/go');
    await tap('Stop');
    expect(coach.pause).toHaveBeenCalledOnce();
    await tap('Continue');
    expect(coach.resume).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(coach.stop).not.toHaveBeenCalled();
  });

  it('ends and saves', async () => {
    run();
    open('/go');
    await tap('Stop');
    await tap('End and save');
    expect(coach.stop).toHaveBeenCalledOnce();
    expect(address()).toBe('/done');
    expect(screen.getByRole('heading', { name: 'Good work' })).toBeDefined();
    expect(screen.getByText('You did 55% of your list.')).toBeDefined();
  });

  it('never says 0% to somebody who did something', async () => {
    run({}, { done: [1, 0] }, '7', 125);
    open('/go');
    await tap('Stop');
    await tap('End and save');
    expect(screen.getByText('You did 1% of your list.')).toBeDefined();
  });

  it('does not say "You stopped" while it still asks', async () => {
    run({}, { done: [0, 0] });
    open('/go');
    await tap('Stop');
    expect(screen.getByRole('dialog').textContent).not.toContain('You stopped');
  });

  it('says so when nothing was done', async () => {
    run({}, { done: [0, 0] });
    open('/go');
    await tap('Stop');
    expect(screen.getByText(/There is nothing to save/)).toBeDefined();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stop' }));
    expect(screen.getByRole('heading', { name: 'Stopped' })).toBeDefined();
    expect(screen.queryByRole('link', { name: 'Save my progress' })).toBeNull();
  });
});

describe('the end', () => {
  it('opens Finished by itself, then Progress', async () => {
    run({}, { status: 'finished', done: [20, 20] });
    open('/go');
    await waitFor(() => expect(address()).toBe('/done'));
    expect(screen.getByRole('heading', { name: 'All done. Well done!' })).toBeDefined();
    expect(await screen.findByRole('link', { name: 'Save my progress' })).toBeDefined();
    await tap('Done', 'link');
    expect(address()).toBe('/progress');
  });

  it('offers the home screen on Android after a finished session', async () => {
    await saveSession('6f1c2f4e-0000-4000-8000-000000000009', {
      started_at: '2026-12-26T08:00:00.000Z',
      ended_at: '2026-12-26T08:10:00.000Z',
      utc_offset_minutes: 330,
      status: 'finished',
      daily_goal: 1,
      items: [],
    });
    const prompt = vi.fn(async () => {});
    open('/done');
    act(() => {
      window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt }));
    });
    await tap('Put the app on my home screen');
    expect(prompt).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Put the app on my home screen' })).toBeNull();
  });
});

it('goes on from its own screen after a reload', async () => {
  vi.mocked(coach.useRun).mockReturnValue(null);
  vi.mocked(coach.useOpenSession).mockReturnValue({ name: 'Curl', done: 7, target: 20 });
  open('/go');
  await tap('Continue Curl 7 of 20');
  expect(coach.continueSession).toHaveBeenCalledOnce();
  expect(address()).toBe('/go');
});

it('without a session it leads back, but not in the moment before one starts', () => {
  vi.useFakeTimers();
  vi.mocked(coach.useRun).mockReturnValue(null);
  open('/go');
  expect(screen.queryByText('No workout is running.')).toBeNull();
  act(() => vi.advanceTimersByTime(500));
  vi.useRealTimers();
  fireEvent.click(screen.getByRole('link', { name: 'Go to my workouts' }));
  expect(address()).toBe('/');
});
