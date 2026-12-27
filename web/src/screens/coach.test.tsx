import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as coach from '../coach';
import { openPhone, readSettings } from '../db';
import { ml } from '../text/ml';
import { lines } from '../voice/lines';
import { run, two } from './test-run';
import { address, open, tap } from './test-tools';

vi.mock('../coach');

beforeEach(async () => {
  await openPhone();
  vi.mocked(coach.useOpenSession).mockReturnValue(null);
});

describe('during a session', () => {
  it('shows what to do now, and how far it is', () => {
    run();
    open('/go');
    expect(screen.getByRole('heading', { name: 'Wrist curl' })).toBeDefined();
    for (const text of ['7', 'Hold', '3 of 20', 'Exercise 2 of 2', '11 min left']) {
      expect(screen.getByText(text)).toBeDefined();
    }
  });

  it('names the next exercise in the rest between two', () => {
    run({ phase: 'break', rep: 0, second: 42, of: 60, say: [] }, {}, { spoken: 'Take a rest.' });
    open('/go');
    expect(screen.getByRole('heading', { name: 'Next: Wrist curl' })).toBeDefined();
    for (const text of ['Rest', '42', '20 times, hold 10 s']) {
      expect(screen.getByText(text)).toBeDefined();
    }
    expect(screen.queryByText('Take a rest.')).toBeNull(); // the word is there already, and large
  });

  it('says how to do it first, and then "Get ready"', () => {
    const items = two({ description: 'Slowly up, slowly down.' });
    run({ phase: 'intro', rep: 0, second: 0 }, {}, { items });
    const first = open('/go');
    expect(screen.getByText('Slowly up, slowly down.')).toBeDefined();
    expect(screen.queryByText('Get ready')).toBeNull(); // the words need the room
    first.unmount();
    run({ phase: 'ready', rep: 1, second: 0 }, {}, { items });
    open('/go');
    expect(screen.getByText('Get ready')).toBeDefined();
    expect(screen.queryByText('Slowly up, slowly down.')).toBeNull();
  });

  it('shows the safety line while it is said', () => {
    const say = [{ say: 'phrase', id: 'safety' } as const];
    const items = two({ description: 'Slowly up.' });
    run({ phase: 'intro', rep: 0, second: 0, say }, {}, { items });
    open('/go');
    expect(screen.getByText(/^Stop if you feel sharp pain/)).toBeDefined();
    expect(screen.queryByText('Slowly up.')).toBeNull();
  });

  it('shows the encouraging line, and the last word of an exercise', () => {
    run({ phase: 'ready', second: 0, say: [{ say: 'phrase', id: 'early_smooth' }] });
    const ready = open('/go');
    expect(screen.getByText(lines.early_smooth.en)).toBeDefined();
    ready.unmount();
    run({ phase: 'relax', second: 0, of: 0 }, {}, { spoken: lines.last_relax.en });
    open('/go');
    expect(screen.getByText('Relax')).toBeDefined();
    expect(screen.getByText(lines.last_relax.en)).toBeDefined();
  });

  it('leaves out the side at the end, where the last word needs the room', () => {
    const items = two({ both_sides: true });
    run({ phase: 'relax', second: 0, of: 0 }, {}, { items, spoken: lines.last_relax.en });
    open('/go');
    expect(screen.getByText(lines.last_relax.en)).toBeDefined();
    expect(screen.getByText(/first side/).className).toContain('hidden');
  });

  it('does not say a word twice where there is no rest', () => {
    run({ phase: 'relax', second: 0, of: 0 }, {}, { spoken: 'Relax' });
    open('/go');
    expect(screen.getAllByText('Relax')).toHaveLength(1);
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
    expect(screen.getByText('Paused')).toBeDefined();
    expect(screen.getByText('Paused while you were away')).toBeDefined();
    await tap('Continue');
    expect(coach.resume).toHaveBeenCalledOnce();
  });

  it('pauses and goes on with the space bar, unless it presses a button', () => {
    vi.useFakeTimers({ toFake: ['performance'] });
    run();
    const first = open('/go');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Skip' }), { key: ' ' });
    fireEvent.keyDown(document.body, { key: 'x' });
    expect(coach.pause).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(coach.pause).toHaveBeenCalledOnce();
    first.unmount();
    run({}, { status: 'paused' });
    open('/go');
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(coach.resume).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it('leaves the space bar for the pause after a click with the mouse', () => {
    run();
    open('/go');
    const pause = screen.getByRole('button', { name: 'Pause' });
    pause.focus(); // as a mouse does
    fireEvent.click(pause, { detail: 1 });
    expect(document.activeElement).not.toBe(pause);
    pause.focus(); // with the Tab key somebody wants to stay there
    fireEvent.click(pause);
    expect(document.activeElement).toBe(pause);
  });

  it('has no Skip on the last exercise, where it would end the session', () => {
    const skip = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Skip' });
    run();
    const last = open('/go');
    expect(skip().className).toContain('invisible'); // only its place stays, so nothing moves
    fireEvent.click(skip());
    expect(coach.skip).not.toHaveBeenCalled();
    last.unmount();
    run({ phase: 'break' }); // before the last one
    open('/go');
    expect(skip().className).not.toContain('invisible');
    fireEvent.click(skip());
    expect(coach.skip).toHaveBeenCalledOnce();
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

describe('settings', () => {
  const sheet = () => screen.queryByRole('dialog', { name: 'Settings' });

  it('are one tap away: the session waits, and goes on with the way back', async () => {
    run();
    open('/go');
    await tap('Settings');
    expect(sheet()).not.toBeNull();
    expect(coach.pause).toHaveBeenCalledOnce();
    fireEvent.keyDown(document.body, { key: ' ' }); // belongs to what lies on top
    expect(coach.pause).toHaveBeenCalledOnce();
    await tap('Continue');
    expect(coach.resume).toHaveBeenCalledOnce();
    expect(sheet()).toBeNull();
    expect(address()).toBe('/go');
  });

  it('do not pause a second time, and Escape goes on as well', async () => {
    run({}, { status: 'paused' });
    open('/go');
    await tap('Settings');
    expect(coach.pause).not.toHaveBeenCalled();
    fireEvent(sheet() as Element, new Event('cancel', { cancelable: true }));
    expect(coach.resume).toHaveBeenCalledOnce();
    expect(sheet()).toBeNull();
  });

  it('change the language of the running session at once', async () => {
    run();
    open('/go');
    await tap('Settings');
    await tap('മലയാളം', 'radio');
    expect(await screen.findByRole('dialog', { name: ml.settings })).toBeDefined();
    expect(screen.getByText(ml.hold)).toBeDefined();
    await tap('English', 'radio');
    expect(await screen.findByText('Hold')).toBeDefined();
  });

  it('let people hear a new speed, once it is kept', async () => {
    let speed = 0;
    vi.mocked(coach.tryVoice).mockImplementation(async () => {
      speed = (await readSettings()).speed;
    });
    run();
    open('/go');
    await tap('Settings');
    await tap('Slow', 'radio');
    await waitFor(() => expect(speed).toBe(0.8));
    expect(coach.tryVoice).toHaveBeenCalledOnce();
  });

  it('change the look at once', async () => {
    run();
    open('/go');
    await tap('Settings');
    await tap('Light', 'radio');
    expect(document.documentElement.dataset.theme).toBe('light');
    await tap('Dark', 'radio');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});

describe('stopping', () => {
  it('pauses first, then asks', async () => {
    run();
    open('/go');
    await tap('Stop');
    expect(coach.pause).toHaveBeenCalledOnce();
    fireEvent.keyDown(document.body, { key: ' ' }); // the question waits for its answer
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
    expect(screen.getByRole('dialog').textContent).toContain('What you did so far is saved.');
    await tap('End and save');
    expect(coach.stop).toHaveBeenCalledOnce();
    expect(address()).toBe('/done');
    expect(screen.getByRole('heading', { name: 'Good work' })).toBeDefined();
    expect(screen.getByText('You did 55% of your plan.')).toBeDefined();
  });

  it('counts both sides, where there are two', async () => {
    run({}, { done: [10, 0] }, { items: two({ reps: 10, both_sides: true }) });
    open('/go');
    await tap('Stop');
    await tap('End and save');
    expect(screen.getByText('You did 25% of your plan.')).toBeDefined();
  });

  it('never says 0% to somebody who did something', async () => {
    run({}, { done: [1, 0] }, { items: two({ reps: 125 }) });
    open('/go');
    await tap('Stop');
    await tap('End and save');
    expect(screen.getByText('You did 1% of your plan.')).toBeDefined();
  });

  it('does not say "Stopped" while it still asks', async () => {
    run({}, { done: [0, 0] });
    open('/go');
    await tap('Stop');
    expect(screen.getByRole('dialog').textContent).not.toContain('Stopped');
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

it('leads to the end when the app has closed the session itself, after more than an hour', async () => {
  run({}, { status: 'stopped', done: [20, 2] });
  open('/go');
  await waitFor(() => expect(address()).toBe('/done'));
  expect(screen.getByText('You did 55% of your plan.')).toBeDefined();
});

it('opens Finished by itself at the end, then Progress', async () => {
  run({}, { status: 'finished', done: [20, 20] });
  open('/go');
  await waitFor(() => expect(address()).toBe('/done'));
  expect(screen.getByRole('heading', { name: 'All done. Well done!' })).toBeDefined();
  expect(await screen.findByRole('link', { name: 'Save my progress' })).toBeDefined();
  await tap('Done', 'link');
  expect(address()).toBe('/progress');
});

it('goes on from its own screen after a reload', async () => {
  vi.mocked(coach.useRun).mockReturnValue(null);
  vi.mocked(coach.useOpenSession).mockReturnValue({
    ...{ workout_id: 'curl', name: 'Curl' },
    ...{ done: 7, target: 20 },
  });
  open('/go');
  await tap('Continue Curl 7 of 20');
  expect(coach.continueSession).toHaveBeenCalledOnce();
  expect(address()).toBe('/go');
});

it('without a session it leads back, but not in the moment before one starts', () => {
  vi.useFakeTimers();
  vi.mocked(coach.useRun).mockReturnValue(null);
  open('/go');
  expect(screen.queryByText('No session is running.')).toBeNull();
  act(() => vi.advanceTimersByTime(500));
  vi.useRealTimers();
  expect(screen.getByText('No session is running.')).toBeDefined();
  fireEvent.click(screen.getByRole('link', { name: 'Go to my plan' }));
  expect(address()).toBe('/');
});
