import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as coach from '../coach';
import { addReady, goOnAsGuest, openPhone, readList, saveMe } from '../db';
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
import {
  address,
  backKey,
  open,
  planned,
  ready,
  session,
  tap,
  type,
  under,
  where,
} from './test-tools';

vi.mock('../coach', { spy: true });
vi.mock('../figure/living', () => import('./test-figure'));

const [chin, turn] = [ready('chin-tuck'), ready('neck-turn')];
const set = SETS.find(({ id }) => id === 'neck-easy') as ExerciseSet;
const names = (exercises: Exercise[]) => exercises.map(({ name }) => name);
const ofPart = (part: string) => EXERCISES.filter(({ body_part }) => body_part === part);

/** The names on the cards, from the top. */
const cards = () =>
  [...document.querySelectorAll('a[href^="/exercises/"] strong')].map((name) => name.textContent);
const inPlan = async () => (await readList()).map(({ workout }) => workout.name);
const map = () => under('Which part of the body?');
/** The row of parts above the exercises of one of them. */
const row = async () =>
  within((await screen.findByRole('button', { name: 'All' })).parentElement as HTMLElement);
const isOn = (button: HTMLElement) => button.getAttribute('aria-pressed') === 'true';

beforeEach(openPhone);
afterEach(() => vi.useRealTimers());

describe('a part of the body', () => {
  it('is chosen by pointing at the coach, and let go in the same way', async () => {
    open('/exercises');
    await waitFor(() => expect(screen.getAllByText(/^See all/)).toHaveLength(BODY_PARTS.length));
    for (const part of BODY_PARTS) expect((await map()).getByText(part.name)).toBeDefined();
    const knee = (await map()).getByText('Knee');
    fireEvent.click(knee);
    const list = await under(/^Knee \d+$/);
    expect(list.getByText(String(ofPart('knee').length))).toBeDefined();
    expect(cards()).toEqual(names(ofPart('knee')));
    expect(isOn(knee)).toBe(true);
    fireEvent.click(knee);
    await waitFor(() => expect(screen.getAllByText(/^See all/)).toHaveLength(BODY_PARTS.length));
    expect(isOn(knee)).toBe(false);
  });

  it('is also chosen by a tap on the coach itself: the nearest one counts', async () => {
    open('/exercises');
    await map();
    const coach = document.querySelector('canvas')?.parentElement as HTMLElement;
    // The coach is 1.7 m high, and the stage 2.4 m wide. Here a metre has 100 px.
    vi.spyOn(coach, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 240, 180));
    const on = (metres: number, aside = 0) => {
      fireEvent.click(coach, { clientX: 120 + aside * 100, clientY: 90 - (metres - 0.85) * 100 });
      return new URLSearchParams(where()).get('part');
    };
    expect([on(1.6), on(1.35, 0.2), on(1.05), on(0.45, -0.1), on(0.05, 0.15)]).toEqual([
      ...['neck', 'shoulder', 'lower-back', 'knee', 'foot'],
    ]);
    expect(on(0.05, 0.15)).toBeNull(); // the same one again lets it go
  });

  it('is a step of its own: the back key brings the map back, and then leads on', async () => {
    await addReady([chin.id]);
    open();
    await tap('Add an exercise', 'link');
    fireEvent.click((await map()).getByText('Knee'));
    fireEvent.click((await row()).getByText('Hip'));
    await waitFor(() => expect(where()).toBe('?part=hip'));
    backKey();
    expect([address(), where()]).toEqual(['/exercises', '']);
    backKey();
    expect(address()).toBe('/');
  });

  it('leads to Home from there in one go', async () => {
    await addReady([chin.id]);
    open();
    await tap('Add an exercise', 'link');
    fireEvent.click((await map()).getByText('Neck'));
    await tap(`Add to my plan: ${turn.name}`);
    await tap('OK, 2 exercises');
    await waitFor(() => expect(address()).toBe('/'));
    expect(await planned()).toHaveLength(2);
  });

  it('is changed in the row of parts, or let go there', async () => {
    open('/exercises?part=knee');
    fireEvent.click((await row()).getByText('Hip'));
    await waitFor(() => expect(cards()).toEqual(names(ofPart('hip'))));
    expect((await row()).getAllByRole('button').filter(isOn)).toHaveLength(1);
    expect(isOn((await row()).getByText('Hip'))).toBe(true);
    fireEvent.click((await row()).getByText('All'));
    await waitFor(() => expect(cards().length).toBeGreaterThan(ofPart('hip').length));
    expect(screen.queryByText('All')).toBeNull();
  });

  it('opens with "See all"', async () => {
    open('/exercises');
    const hand = await under('Wrist and hand');
    fireEvent.click(hand.getByText(`See all ${ofPart('hand').length}`));
    await waitFor(() => expect(cards()).toEqual(names(ofPart('hand'))));
  });

  it('is still chosen after looking at one of its exercises', async () => {
    open('/exercises?part=neck');
    await tap(new RegExp(`^${chin.name}`), 'link');
    expect(address()).toBe(`/exercises/${chin.id}`);
    await tap('Back');
    await waitFor(() => expect(cards()).toEqual(names(ofPart('neck'))));
  });

  it('that does not exist shows all of them', async () => {
    open('/exercises?part=tail');
    await waitFor(() => expect(screen.getAllByText(/^See all/)).toHaveLength(BODY_PARTS.length));
  });

  it('presses nothing else when shaky hands tap it twice', async () => {
    vi.useFakeTimers({ toFake: ['performance'] });
    await goOnAsGuest();
    open('/exercises');
    const near = { detail: 1, clientX: 100, clientY: 300 };
    fireEvent.click((await map()).getByText('Neck'), near);
    const add = await screen.findByRole('button', { name: `Take these 5: ${set.name}` });
    fireEvent.click(add, { ...near, clientX: 104, detail: 2 }); // here was the map a moment ago
    await tap('Home', 'link');
    expect(await screen.findByRole('link', { name: 'Choose my exercises' })).toBeDefined();
    expect(await inPlan()).toEqual([]);
  });
});

describe('searching', () => {
  const towels = EXERCISES.filter(({ needs }) => needs.includes('towel'));
  const neck = BODY_PARTS[0] as BodyPart;

  it.each([
    ['its name', chin.name, [chin]],
    ['what physiotherapists call it', chin.also, [chin]],
    ['a thing that it needs', 'towel', towels],
    ['a thing, in Malayalam', ml.need.towel, towels],
    ['a part of the body', 'neck', ofPart('neck')],
    ['a part of the body, in Malayalam', neck.name_ml, ofPart('neck')],
  ])('finds an exercise by %s', async (_, words, wanted) => {
    open('/exercises?part=hip');
    await type('Search', ` ${words} `);
    await waitFor(() => expect(cards()).toEqual(expect.arrayContaining(names(wanted))));
    expect(cards().length).toBeLessThan(EXERCISES.length / 2);
    expect(screen.getByText(new RegExp(`^${cards().length} exercises?$`))).toBeDefined();
  });

  it('shows the ready sets first when somebody looks for a part of the body', async () => {
    open('/exercises');
    await type('Search', 'neck pain');
    const sets = await under('Ready sets');
    const wanted = SETS.filter(({ body_part }) => body_part === 'neck').map(({ name }) => name);
    expect(sets.getAllByRole('heading', { level: 3 }).map((each) => each.textContent)).toEqual(
      wanted,
    );
    await type('Search', 'towel');
    await waitFor(() => expect(screen.queryByText('Ready sets')).toBeNull());
    expect(cards()).not.toEqual([]);
  });

  it('leads to an own exercise when nothing fits', async () => {
    open('/exercises');
    await type('Search', 'bicycle');
    expect(await screen.findByText(/^Nothing found\. Try another word/)).toBeDefined();
    expect(cards()).toEqual([]);
    await tap(/^Not here\?/, 'link');
    expect(address()).toBe('/new');
  });

  it('is still there on the way back from an exercise, but not on a new visit', async () => {
    const words = () => screen.getByRole<HTMLInputElement>('searchbox').value;
    open('/exercises');
    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'tennis elbow' } });
    const found = await screen.findAllByRole('link', { name: /weight/i });
    fireEvent.click(found[0] as HTMLElement);
    await tap('Back');
    await waitFor(() => expect(words()).toBe('tennis elbow'));
    await tap('Me', 'link');
    await tap('Exercises', 'link');
    await screen.findByRole('heading', { level: 1, name: 'Exercises' });
    expect(words()).toBe('');
  });

  it('puts the keyboard away with its Search key', async () => {
    open('/exercises');
    const field = await screen.findByRole('searchbox');
    field.focus();
    fireEvent.keyDown(field, { key: 'k' });
    expect(document.activeElement).toBe(field);
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(document.activeElement).not.toBe(field);
  });

  it('is over when a part is chosen', async () => {
    open('/exercises');
    await type('Search', 'bicycle');
    await screen.findByText(/^Nothing found/);
    fireEvent.click((await map()).getByText('Neck'));
    await waitFor(() => expect(cards()).toEqual(names(ofPart('neck'))));
    expect(screen.getByLabelText<HTMLInputElement>('Search').value).toBe('');
  });
});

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
