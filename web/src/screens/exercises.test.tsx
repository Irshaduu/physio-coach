/** Taking exercises: the cards, the ready sets, and OK. Finding them: exercises-find.test.tsx. */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as coach from '../coach';
import { addReady, openPhone, readList, saveMe } from '../db';
import {
  BODY_PARTS,
  type BodyPart,
  EXERCISES,
  type Exercise,
  type ExerciseSet,
  exercisesOf,
  SETS,
} from '../library';
import { en } from '../text/en';
import { ml } from '../text/ml';
import { shown } from './test-figure';
import { waits } from './test-run';
import { address, cards, open, planned, ready, session, tap, under } from './test-tools';

vi.mock('../coach', { spy: true });
vi.mock('../figure/living', () => import('./test-figure'));

const [chin, turn] = [ready('chin-tuck'), ready('neck-turn')];
const set = SETS.find(({ id }) => id === 'neck-easy') as ExerciseSet;
const names = (exercises: Exercise[]) => exercises.map(({ name }) => name);
const ofPart = (part: string) => EXERCISES.filter(({ body_part }) => body_part === part);

const inPlan = async () => (await readList()).map(({ workout }) => workout.name);
const isOn = (button: HTMLElement) => button.getAttribute('aria-pressed') === 'true';

beforeEach(openPhone);
afterEach(() => vi.useRealTimers());

it('the coach moves on a card while a mouse is over it, but not under a finger', async () => {
  open('/exercises?part=neck');
  const button = await screen.findByRole('button', { name: `Add to my plan: ${chin.name}` });
  const card = button.parentElement as HTMLElement;
  fireEvent.pointerEnter(card, { pointerType: 'touch' });
  expect(shown()).toBeNull();
  fireEvent.pointerEnter(card, { pointerType: 'mouse' });
  expect(shown()).toBe('chin-tuck: show');
  fireEvent.pointerLeave(card, { pointerType: 'mouse' });
  expect(shown()).toBeNull();
});

describe('the round button of a card', () => {
  it('puts the exercise into my plan, and takes it off again', async () => {
    open('/exercises?part=neck');
    const button = await screen.findByRole('button', { name: `Add to my plan: ${chin.name}` });
    const before = cards();
    fireEvent.click(button);
    await waitFor(() => expect(button.getAttribute('aria-label')).toMatch(/^In your plan: /));
    expect(isOn(button)).toBe(true);
    expect(await inPlan()).toEqual([chin.name]);
    expect(cards()).toEqual(before); // nothing moved: a second tap finds the same card

    fireEvent.click(button);
    await waitFor(() => expect(button.getAttribute('aria-label')).toMatch(/^Add to my plan: /));
    expect(isOn(button)).toBe(false);
    expect(await screen.findByText(`Taken out: "${chin.name}"`)).toBeDefined();
    await tap('Undo');
    await waitFor(() => expect(isOn(button)).toBe(true));
    expect(await inPlan()).toEqual([chin.name]);
  });

  it('adds with the numbers that somebody has chosen on its page', async () => {
    open(`/exercises/${turn.id}`);
    fireEvent.change(await screen.findByLabelText('Times'), { target: { value: '9' } });
    await tap('Exercises', 'link');
    await tap(`Add to my plan: ${turn.name}`);
    await waitFor(async () => expect(await readList()).toMatchObject([{ reps: 9 }]));
  });

  it('adds with the numbers that the exercise suggests', async () => {
    open('/exercises?part=neck');
    await tap(`Add to my plan: ${chin.name}`);
    await waitFor(async () => expect(await readList()).toMatchObject([{ ...chin.suggested }]));
  });
});

describe('a ready set', () => {
  const all = exercisesOf(set);

  it('is in the plan after one tap, in its order, and Start is there', async () => {
    open('/exercises?part=neck');
    await tap(`Take these ${all.length}: ${set.name}`);
    await waitFor(() => expect(address()).toBe('/'));
    expect(await planned()).toEqual(names(all)); // at once, see main-path.spec.ts
    expect(screen.getByRole('button', { name: 'Start' })).toBeDefined();
    expect(screen.getByText(/^5 exercises, about \d+ min$/)).toBeDefined();
  });

  it('adds only what is not in the plan yet, and nothing twice', async () => {
    const [first, second, ...others] = all as [Exercise, Exercise, ...Exercise[]];
    const mine = { ...second.suggested, reps: 4 };
    await addReady([second.id], new Map([[second.id, mine]]));
    await addReady([first.id]);
    const visit = open('/exercises?part=neck');
    await tap(`Take ${others.length} more: ${set.name}`);
    await waitFor(async () => expect(await inPlan()).toEqual(names([second, first, ...others])));
    expect((await readList())[0]).toMatchObject(mine); // my own numbers stay
    visit.unmount();
    open('/exercises?part=neck');
    const button = await screen.findByRole('button', { name: `In your plan: ${set.name}` });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button);
    expect(address()).toBe('/exercises');
    expect(await inPlan()).toHaveLength(all.length);
  });

  it('is offered for its part of the body only, and says who should ask first', async () => {
    open('/exercises?part=hip');
    const sets = await under('Ready sets');
    const hip = SETS.filter(({ body_part }) => body_part === 'hip');
    expect(sets.getAllByRole('heading', { level: 3 }).map((each) => each.textContent)).toEqual(
      hip.map(({ name }) => name),
    );
    expect(sets.getByText(en.ask_first)).toBeDefined();
  });

  it('shows three of its exercises, and how many more there are', async () => {
    open('/exercises?part=neck');
    const card = (await screen.findByRole('heading', { name: set.name })).closest('li');
    const pictures = [...(card?.querySelectorAll('img') ?? [])];
    expect(pictures.map((each) => each.getAttribute('src'))).toEqual(
      all.slice(0, 3).map(({ slug }) => `/library/${slug}.svg`),
    );
    expect(within(card as HTMLElement).getByText(`+${all.length - 3}`)).toBeDefined();
  });
});

describe('OK', () => {
  const ok = () => screen.queryByRole('button', { name: /^OK/ });
  /** From Home by the tab, as people do. */
  const visit = async () => {
    open('/me');
    await tap('Exercises', 'link');
    fireEvent.click(await screen.findByText('Neck', { selector: 'button *, button' }));
  };

  it('leads somebody new to Start, as long as something is chosen', async () => {
    open('/exercises?part=neck');
    await tap(`Add to my plan: ${chin.name}`);
    expect(await screen.findByRole('button', { name: 'OK, 1 exercise' })).toBeDefined();
    await tap(`In your plan: ${chin.name}`);
    await waitFor(() => expect(ok()).toBeNull());
    await tap(`Add to my plan: ${chin.name}`);
    await tap(`Add to my plan: ${turn.name}`);
    await tap('OK, 2 exercises');
    expect(address()).toBe('/');
    expect(await screen.findByRole('button', { name: 'Start' })).toBeDefined();
  });

  it('is there for everybody who has changed something here', async () => {
    await session(0, 3);
    await addReady([chin.id]);
    await visit();
    await screen.findByRole('button', { name: `In your plan: ${chin.name}` });
    expect(ok()).toBeNull();
    await tap(`Add to my plan: ${turn.name}`);
    expect(await screen.findByRole('button', { name: 'OK, 2 exercises' })).toBeDefined();
    await tap(`In your plan: ${turn.name}`);
    await waitFor(() => expect(ok()).toBeNull()); // as it was before
  });

  it('is still there after a look at an exercise', async () => {
    await session(0, 3);
    await addReady([chin.id]);
    await visit();
    await tap(new RegExp(`^${turn.name}`), 'link');
    await tap('Add to my plan');
    expect(await screen.findByRole('button', { name: 'OK, 2 exercises' })).toBeDefined();
  });

  it('makes room for the bar while a session waits', async () => {
    vi.spyOn(coach, 'useOpenSession');
    waits();
    open('/exercises?part=neck');
    await tap(`Add to my plan: ${chin.name}`);
    expect(await screen.findByRole('button', { name: `In your plan: ${chin.name}` })).toBeDefined();
    expect(screen.getByRole('button', { name: /^Continue/ })).toBeDefined();
    expect(ok()).toBeNull();
  });
});

it('no row makes the page wider than the phone', async () => {
  open('/exercises?part=knee');
  await under('Ready sets');
  // Without a frame, the words for screen readers in it would stand far outside.
  const rows = [...document.querySelectorAll('.overflow-x-auto')];
  expect(rows.map(({ classList }) => classList.contains('relative'))).toEqual([true]);
});

it('leads to my own exercise from the top', async () => {
  open('/exercises');
  await tap('Make my own exercise', 'link');
  expect(address()).toBe('/new');
});

it('speaks Malayalam', async () => {
  await saveMe({ language: 'ml' });
  open('/exercises?part=neck');
  const neck = BODY_PARTS[0] as BodyPart;
  expect(await screen.findByRole('heading', { name: ml.tab_exercises })).toBeDefined();
  const count = ofPart('neck').length;
  expect(screen.getByRole('heading', { name: `${neck.name_ml} ${count}` })).toBeDefined();
  expect(cards()).toEqual(ofPart('neck').map(({ name, name_ml }) => name_ml || name));
});
