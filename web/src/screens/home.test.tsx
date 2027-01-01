/** Where people land: before Start, and in every pause. */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as coach from '../coach';
import { addReady, deleteWorkout, openPhone, saveMe } from '../db';
import { nameOf } from '../text';
import { screens as ml } from '../text/ml/screens';
import { mirrored, shown } from './test-figure';
import { item, two, waits } from './test-run';
import { address, open, own, planned, ready, session, tap } from './test-tools';

vi.mock('../coach', { spy: true });
vi.mock('../figure/living', () => import('./test-figure'));

const [chin, turn] = [ready('chin-tuck'), ready('neck-turn')];
const clock = (day: number, hour: number) => vi.setSystemTime(new Date(2026, 11, day, hour, 30));
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const has = (name: string) => screen.queryByRole('button', { name }) !== null;

beforeEach(async () => {
  waits(null);
  vi.mocked(coach.useListMinutes).mockReturnValue(62);
  vi.mocked(coach.startSession).mockResolvedValue();
  vi.mocked(coach.continueSession).mockResolvedValue();
  vi.mocked(coach.stop).mockReturnValue();
  vi.useFakeTimers({ toFake: ['Date', 'performance'] });
  clock(26, 10);
  await openPhone();
});
afterEach(() => vi.useRealTimers());

describe('the greeting', () => {
  it.each([
    [3, 'Good evening, Asha'],
    [4, 'Good morning, Asha'],
    [11, 'Good morning, Asha'],
    [12, 'Good afternoon, Asha'],
    [16, 'Good afternoon, Asha'],
    [17, 'Good evening, Asha'],
  ])('after %i o’clock is "%s"', async (hour, words) => {
    clock(26, hour);
    await saveMe({ name: 'Asha' });
    await own('Wrist curl');
    open();
    expect(await screen.findByText(words)).toBeDefined();
  });

  it('goes without a name', async () => {
    await own('Wrist curl');
    open();
    expect(await screen.findByText('Good morning')).toBeDefined();
  });

  it('makes room for what was done today, until the next morning', async () => {
    clock(26, 21);
    await own('Wrist curl');
    await saveMe({ daily_goal: 2 });
    await session(0, 20, { goal: 2 });
    open();
    expect(await screen.findByText('1 of 2 sessions today')).toBeDefined();
    expect(screen.queryByText('Good evening')).toBeNull();
    clock(27, 8);
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(screen.getByText('Good morning')).toBeDefined();
    expect(screen.queryByText(/sessions today$/)).toBeNull();
  });
});

describe('what was done today', () => {
  /** What stands there, and whether it has a tick. */
  const words = async (line: RegExp) => {
    const shown = await screen.findByText(line);
    return `${shown.querySelector('svg') ? 'tick: ' : ''}${shown.textContent}`;
  };
  beforeEach(() => own('Wrist curl'));

  it.each([
    [1, [20], 'tick: 1 of 1 session today'],
    [1, [14], 'tick: 1 of 1 session today'],
    [1, [2], 'Today: 10%'], // hardly begun
    [3, [20], '1 of 3 sessions today'],
    [2, [20, 20], 'Today: 50%'], // both in the morning, and only one of them counts
  ] as const)('with a goal of %i, after %j of 20 times', async (goal, all, expected) => {
    await saveMe({ daily_goal: goal });
    for (const done of all) await session(0, done, { goal });
    open();
    expect(await words(/today|Today/)).toBe(expected);
  });
});

describe('days in a row', () => {
  const flame = () => screen.queryByRole('link', { name: /days in a row$/ });

  it('are shown from the second one on, and lead to the progress', async () => {
    await own('Wrist curl');
    await session(0, 20);
    const first = open();
    await screen.findByText('1 of 1 session today');
    expect(flame()).toBeNull();
    first.unmount();
    await session(1, 20);
    open();
    await waitFor(() => expect(flame()?.textContent).toBe('2days in a row'));
    fireEvent.click(flame() as Element);
    expect(address()).toBe('/progress');
  });

  it('stay until today is over', async () => {
    await own('Wrist curl');
    for (const ago of [1, 2, 3]) await session(ago, 20);
    open();
    await waitFor(() => expect(flame()?.textContent).toBe('3days in a row'));
    expect(screen.getByText('Good morning')).toBeDefined();
  });
});

it('changes the language from the list of all, and back', async () => {
  await addReady([chin.id]);
  open();
  // The first button is that of the bar at the side of a computer.
  const list = async (now: string) =>
    fireEvent.click((await screen.findAllByRole('button', { name: now })).at(-1) as HTMLElement);
  await list('Language: English');
  expect(screen.getByRole('button', { name: 'English' }).ariaPressed).toBe('true');
  await tap('മലയാളം');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(await screen.findByRole('heading', { name: nameOf(chin, 'ml') })).toBeDefined();
  expect(nameOf(chin, 'ml')).not.toBe(chin.name);
  expect(button(ml.start)).toBeDefined();
  await list('ഭാഷ: മലയാളം');
  await tap('English');
  expect(await screen.findByRole('heading', { name: chin.name })).toBeDefined();
});

describe('before Start', () => {
  it('shows how much there is, and the first exercise with its numbers', async () => {
    await addReady([chin.id, turn.id]);
    open();
    const title = await screen.findByRole('heading', { level: 1 });
    expect(title.textContent).toBe('2 exercises, about 62\u00a0min');
    const now = screen.getByRole('heading', { name: chin.name }).parentElement;
    expect(now?.textContent).toContain('10 times, hold 5\u00a0s');
    expect(shown()).toBe('chin-tuck: show');
    expect(['Stop', 'Skip', 'Continue'].filter(has)).toEqual([]);
  });

  it('starts with one tap, and only once', async () => {
    await addReady([chin.id]);
    open();
    await tap('Start');
    fireEvent.click(button('Start'));
    await waitFor(() => expect(address()).toBe('/go'));
    expect(coach.startSession).toHaveBeenCalledOnce();
    expect(coach.continueSession).not.toHaveBeenCalled();
  });

  it('stays as it was until the session is there: nothing flickers', async () => {
    let start = () => {};
    vi.mocked(coach.startSession).mockReturnValue(new Promise((done) => (start = done)));
    await addReady([chin.id]);
    const { rerender } = open();
    await tap('Start');
    waits(); // the coach has begun already
    rerender(<span />);
    expect(screen.queryByText('Paused')).toBeNull();
    start();
  });

  it('is there again when the session could not start', async () => {
    vi.mocked(coach.startSession).mockRejectedValueOnce(new Error('no room'));
    await addReady([chin.id]);
    open();
    await tap('Start');
    await waitFor(() => expect(coach.startSession).toHaveBeenCalledOnce());
    await act(async () => {});
    await tap('Start');
    await waitFor(() => expect(address()).toBe('/go'));
  });

  it('starts with the space bar, unless it presses something else', async () => {
    await addReady([chin.id]);
    open();
    await screen.findByRole('heading', { level: 1 });
    fireEvent.keyDown(screen.getByRole('link', { name: 'My plan' }), { key: ' ' });
    fireEvent.keyDown(document.body, { key: 'x' });
    expect(coach.startSession).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(coach.startSession).toHaveBeenCalledOnce();
    await waitFor(() => expect(address()).toBe('/go'));
  });
});

describe('a pause', () => {
  it('shows how far the session is, and what comes next', async () => {
    await own('Wrist curl');
    waits();
    open();
    expect(await screen.findByRole('heading', { level: 1, name: 'Paused' })).toBeDefined();
    expect(screen.getByText('Exercise 2 of 2').textContent).toBe('Exercise 2 of 2, 11 min left');
    const now = screen.getByRole('heading', { name: 'Wrist curl' }).parentElement;
    expect(now?.textContent).toContain('3 of 20');
    expect(screen.queryByText('Paused while you were away')).toBeNull();
  });

  it('says which side it is, and how much there is to do before the first time', async () => {
    const items = two({ reps: 10, both_sides: true });
    waits({ side: 2, rep: 3 }, { items });
    const second = open();
    expect(await screen.findByText('3 of 10, second side')).toBeDefined();
    second.unmount();
    waits({ phase: 'intro', rep: 0 }, { items });
    open();
    expect(await screen.findByText('10 times each side, hold 10 s')).toBeDefined();
  });

  it('lets the coach rest, in a mirror for the second side, and says what to be careful about', async () => {
    const raise = ready('straight-leg-raise');
    const items = [item('Quad sets'), item(raise.name, { workout_id: raise.id })];
    waits({ side: 2 }, { items, away: true });
    open();
    expect(await screen.findByText(raise.careful)).toBeDefined();
    expect(screen.getByText('Paused while you were away')).toBeDefined();
    expect(shown()).toBe('straight-leg-raise: rest');
    expect(mirrored()).toBe(true);
  });

  it('goes on with Continue', async () => {
    waits();
    open();
    await tap('Continue');
    await waitFor(() => expect(address()).toBe('/go'));
    expect(coach.continueSession).toHaveBeenCalledExactlyOnceWith();
    expect(coach.startSession).not.toHaveBeenCalled();
  });

  it('goes on with the next exercise with Skip, which is not there at the last one', async () => {
    waits();
    const last = open();
    await screen.findByText('Paused');
    expect(button('Skip').className).toContain('invisible'); // only its place stays
    last.unmount();
    waits({ item: 0 });
    open();
    await tap('Skip');
    await waitFor(() => expect(address()).toBe('/go'));
    expect(coach.continueSession).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('asks before it ends, and Escape changes nothing', async () => {
    waits();
    open();
    await tap('Stop');
    const question = screen.getByRole('dialog', { name: 'Stop this session?' });
    fireEvent.keyDown(document.body, { key: ' ' }); // belongs to the question
    fireEvent(question, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(coach.continueSession).not.toHaveBeenCalled();
    await tap('Stop');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(address()).toBe('/go'));
    expect(coach.stop).not.toHaveBeenCalled();
  });

  it('ends the session, and Done leads back here', async () => {
    waits();
    open();
    await tap('Stop');
    await tap('End and save');
    expect(coach.stop).toHaveBeenCalledOnce();
    expect(address()).toBe('/done');
    expect(screen.getByText('You did 55% of your plan.')).toBeDefined();
    waits(null);
    await own('Wrist curl');
    await tap('Done');
    await waitFor(() => expect(address()).toBe('/'));
  });

  it('that is stopped with nothing done leaves Home ready for the next Start', async () => {
    await own('Wrist curl');
    waits({ rep: 1 }, { done: [0, 0] });
    vi.mocked(coach.stop).mockImplementationOnce(() => void waits(null));
    open();
    await tap('Stop');
    const question = within(screen.getByRole('dialog'));
    fireEvent.click(question.getByRole('button', { name: 'Stop' }));
    expect(await screen.findByRole('button', { name: 'Start' })).toBeDefined();
    expect(address()).toBe('/');
    vi.advanceTimersByTime(1000);
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(coach.startSession).toHaveBeenCalledOnce();
  });

  it('is over with one tap when what was left has been taken out of the plan', async () => {
    waits({ phase: 'done', rep: 0 });
    open();
    expect(await screen.findByRole('heading', { name: 'Nothing is left to do.' })).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Wrist curl' })).toBeNull();
    expect(screen.queryByText(/min left/)).toBeNull();
    expect(['Continue', 'Stop', 'Skip'].filter(has)).toEqual([]);
    await tap('Done');
    expect(coach.continueSession).toHaveBeenCalledExactlyOnceWith(); // it goes on to its end
    await waitFor(() => expect(address()).toBe('/go'));
  });

  it('can go on when the plan is empty by now, and leads to nothing that is empty', async () => {
    waits();
    open();
    expect(await screen.findByRole('button', { name: 'Continue' })).toBeDefined();
    expect(screen.queryByText(/^0 exercises/)).toBeNull();
    expect(screen.queryByRole('link', { name: 'My plan' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Add an exercise' })).toBeDefined();
  });
});

describe('the plan in small pictures', () => {
  const plan = async () => within(await screen.findByRole('region', { name: 'My plan' }));

  it('is in its order, and each picture opens its exercise', async () => {
    await addReady([chin.id]);
    const id = await own('Wrist curl');
    const first = open();
    expect(await planned()).toEqual([chin.name, 'Wrist curl']);
    await tap(new RegExp(`^${chin.name}`), 'link');
    expect(address()).toBe(`/exercises/${chin.id}`);
    first.unmount();
    open();
    await tap(/^Wrist curl/, 'link');
    expect(address()).toBe(`/workouts/${id}`);
  });

  it('marks the exercise of now, and those that are done', async () => {
    await addReady([chin.id, turn.id]);
    const items = [chin, turn].map(({ name, id }) => item(name, { workout_id: id }));
    waits({}, { items });
    open();
    const links = (await plan()).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([null, 'step', null]);
    expect(links.map((link) => /Done$/.test(link.textContent ?? ''))).toEqual([
      ...[true, false], // the last one is "Add"
      false,
    ]);
  });

  it('leads to more exercises, and to everything that can be changed', async () => {
    await own('Wrist curl');
    const first = open();
    await tap('Add an exercise', 'link');
    expect(address()).toBe('/exercises');
    first.unmount();
    open();
    await tap('My plan', 'link');
    expect(address()).toBe('/plan');
  });

  it('makes room for the message while something can be taken back', async () => {
    const id = await own('Wrist curl');
    await addReady([chin.id]);
    open();
    await planned();
    await act(() => deleteWorkout(id));
    await tap('Undo');
    await waitFor(async () => expect(await planned()).toEqual(['Wrist curl', chin.name]));
  });
});
