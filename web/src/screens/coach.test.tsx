import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as coach from '../coach';
import { openPhone } from '../db';
import { buildCues } from '../engine';
import { coach as english } from '../text/en/coach';
import type { Phrase } from '../voice/lines';
import { run, two } from './test-run';
import { address, open, tap } from './test-tools';

vi.mock('../coach');

beforeEach(openPhone);

describe('during a session', () => {
  it('shows what to do now, and how far it is', () => {
    run();
    open('/go');
    expect(screen.getByRole('heading', { name: 'Wrist curl' })).toBeDefined();
    for (const text of ['7', 'Hold', '3 of 20', 'Exercise 2 of 2', ', 11 min left']) {
      expect(screen.getByText(text)).toBeDefined();
    }
  });

  it('names the next exercise in the rest between two', () => {
    run({ phase: 'break', rep: 0, second: 42, of: 60, say: [] });
    open('/go');
    expect(screen.getByRole('heading', { name: 'Next: Wrist curl' })).toBeDefined();
    for (const text of ['Rest', '42', '20 times, hold 10 s']) {
      expect(screen.getByText(text)).toBeDefined();
    }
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

  it('shows how the coach introduces herself, and the safety line', () => {
    const [cue] = buildCues(two({ description: 'Slowly up.' }), { breakSeconds: 30, session: 0 });
    run({ ...cue, item: 1 }, {}, { items: two({ description: 'Slowly up.' }) });
    open('/go');
    expect(screen.getByText(/^Hi, I'm Jessie/)).toBeDefined();
    expect(screen.getByText(/^Stop if you feel sharp pain/)).toBeDefined();
    expect(screen.queryByText('Slowly up.')).toBeNull();
  });

  const say = (phrase: Phrase) => [{ say: 'phrase', phrase, shown: true } as const];
  const half = english.packs.half[0] as string;
  const over = english.packs.over[0] as string;

  it('shows the kind word before a time, and after an exercise', () => {
    run({ phase: 'ready', second: 0, say: say('half 0') });
    const ready = open('/go');
    expect(screen.getByText(half)).toBeDefined();
    ready.unmount();
    run({ phase: 'relax', second: 0, of: 0, say: say('over 0') });
    open('/go');
    expect(screen.getByText('Relax')).toBeDefined();
    expect(screen.getByText(over)).toBeDefined();
  });

  it('leaves out the side at the end, where the last word needs the room', () => {
    const items = two({ both_sides: true });
    run({ phase: 'relax', second: 0, of: 0, say: say('over 0') }, {}, { items });
    open('/go');
    expect(screen.getByText(over)).toBeDefined();
    expect(screen.getByText(/first side/).className).toContain('hidden');
  });

  it('does not say a word twice where there is no rest', () => {
    run({ phase: 'relax', second: 0, of: 0, say: [{ say: 'phrase', phrase: 'relax' }] });
    open('/go');
    expect(screen.getAllByText('Relax')).toHaveLength(1);
  });

  it('has only what is needed: no places where a slip would leave it', () => {
    run();
    open('/go');
    expect(screen.getAllByRole('button').map((each) => each.textContent)).toEqual([
      ...['Stop', 'Pause', 'Skip'],
    ]);
    expect(screen.queryAllByRole('link')).toEqual([]);
  });

  it('pauses with one tap, or with the space bar unless it presses a button', async () => {
    run();
    open('/go');
    await tap('Pause');
    expect(coach.pause).toHaveBeenCalledOnce();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Skip' }), { key: ' ' });
    fireEvent.keyDown(document.body, { key: 'x' });
    expect(coach.pause).toHaveBeenCalledOnce();
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(coach.pause).toHaveBeenCalledTimes(2);
  });

  it('leads to Home in every pause, also when the phone had stopped the app', async () => {
    run({}, { status: 'paused', away: true });
    open('/go');
    await waitFor(() => expect(address()).toBe('/'));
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

describe('stopping', () => {
  it('pauses first, then asks', async () => {
    run();
    open('/go');
    await tap('Stop');
    expect(coach.pause).toHaveBeenCalledOnce();
    expect(screen.getByText('Paused')).toBeDefined();
    fireEvent.keyDown(document.body, { key: ' ' }); // the question waits for its answer
    expect(coach.pause).toHaveBeenCalledOnce();
    await tap('Continue');
    expect(coach.continueSession).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(address()).toBe('/go');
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

  it('says so when nothing was done, and leads straight to Home', async () => {
    run({}, { done: [0, 0] });
    open('/go');
    await tap('Stop');
    expect(screen.getByText(/there is nothing to save/)).toBeDefined();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stop' }));
    expect(coach.stop).toHaveBeenCalledOnce();
    expect(address()).toBe('/');
  });
});

it('leads to Home when the app has closed a session in which nothing was done', async () => {
  run({}, { status: 'stopped', done: [0, 0] });
  open('/go');
  await waitFor(() => expect(address()).toBe('/'));
});

it('leads to the end when the app has closed the session itself, after more than an hour', async () => {
  run({}, { status: 'stopped', done: [20, 2] });
  open('/go');
  await waitFor(() => expect(address()).toBe('/done'));
  expect(screen.getByText('You did 55% of your plan.')).toBeDefined();
});

it('leads to Home when another tab has ended the session', async () => {
  run();
  const { askAgain } = open('/go');
  vi.mocked(coach.useRun).mockReturnValue(null);
  askAgain();
  await waitFor(() => expect(address()).toBe('/'));
});

it('opens Finished by itself at the end, then Home', async () => {
  run({}, { status: 'finished', done: [20, 20] });
  open('/go');
  await waitFor(() => expect(address()).toBe('/done'));
  expect(screen.getByRole('heading', { name: 'All done. Well done!' })).toBeDefined();
  expect(await screen.findByRole('link', { name: 'Make an account' })).toBeDefined();
  await tap('Done');
  expect(address()).toBe('/');
});

it('is on Home after a reload', async () => {
  vi.mocked(coach.useRun).mockReturnValue(null);
  open('/go');
  await waitFor(() => expect(address()).toBe('/'));
});
