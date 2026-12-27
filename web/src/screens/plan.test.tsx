import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { addReady, openPhone, saveMe } from '../db';
import { EXERCISES } from '../library';
import { ml } from '../text/ml';
import { address, open, own, planned, ready, tap, under } from './test-tools';

const chin = ready('chin-tuck');
const photo = new Blob(['photo'], { type: 'image/jpeg' });

/** The card of an exercise in my plan. */
const card = async (name: string) => {
  const all = (await under('My plan')).getAllByRole('listitem');
  return all.find((each) => within(each).queryByText(name)) as HTMLElement;
};
const pictureOf = async (name: string) =>
  (await card(name)).querySelector('img')?.getAttribute('src') ?? null;

beforeEach(openPhone);

describe('the order', () => {
  it('changes one place at a time', async () => {
    for (const name of ['One', 'Two', 'Three']) await own(name);
    open();
    await tap('Change the order');
    await tap('Three: up');
    await waitFor(async () => expect(await planned()).toEqual(['One', 'Three', 'Two']));
    await tap('Three: up');
    await waitFor(async () => expect(await planned()).toEqual(['Three', 'One', 'Two']));
    await tap('Three: down');
    await waitFor(async () => expect(await planned()).toEqual(['One', 'Three', 'Two']));
    await tap('Done');
    expect(
      await screen.findByRole('link', { name: 'Three 10 times, hold 5\u00a0s' }),
    ).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Three: up' })).toBeNull();
  });

  it('is changed with one button, which keeps the focus', async () => {
    await own('One');
    await own('Two');
    open();
    const button = await screen.findByRole('button', { name: 'Change the order' });
    button.focus();
    fireEvent.click(button);
    expect(screen.getByRole('button', { name: 'Done' })).toBe(document.activeElement);
    fireEvent.click(document.activeElement as HTMLElement);
    expect(screen.getByRole('button', { name: 'Change the order' })).toBe(document.activeElement);
  });

  it('ends at the first and the last place', async () => {
    for (const name of ['One', 'Two']) await own(name);
    open();
    await tap('Change the order');
    const off = (name: string) =>
      screen.getByRole('button', { name }).getAttribute('aria-disabled') === 'true';
    expect(['One: up', 'One: down', 'Two: up', 'Two: down'].map(off)).toEqual([
      ...[true, false],
      ...[false, true],
    ]);
    await tap('One: up');
    await tap('Two: down');
    expect(await planned()).toEqual(['One', 'Two']);
  });

  it('cannot be changed when there is only one', async () => {
    await own('One');
    open();
    await under('My plan');
    expect(screen.queryByRole('button', { name: 'Change the order' })).toBeNull();
  });
});

describe('a card', () => {
  it('opens the steps of a ready-made exercise, and the form of an own one', async () => {
    await addReady([chin.id]);
    const id = await own('Wrist curl');
    const today = open();
    await tap(/Wrist curl/, 'link');
    expect(address()).toBe(`/workouts/${id}`);
    today.unmount();
    open();
    await tap(new RegExp(chin.name), 'link');
    expect(address()).toBe(`/exercises/${chin.id}`);
  });

  it('says how much, also for both sides and for exercises that move', async () => {
    const moving = EXERCISES.find(({ moves, sided }) => moves && !sided) ?? chin;
    await own('Wrist curl', { reps: 1, hold_seconds: 7 });
    await own('Leg raise', { reps: 8, hold_seconds: 6, both_sides: true });
    const numbers = { ...moving.suggested, reps: 3, hold_seconds: 30 };
    await addReady([moving.id], new Map([[moving.id, numbers]]));
    open();
    expect((await card('Wrist curl')).textContent).toContain('1 time, hold 7\u00a0s');
    expect((await card('Leg raise')).textContent).toContain('8 times each side, hold 6\u00a0s');
    expect((await card(moving.name)).textContent).toContain('3 times, 30\u00a0s each');
  });

  it('shows the drawing, my photo, the part of the body, or the first letter', async () => {
    await addReady([chin.id]);
    await own('With a photo', { body_part: 'knee' }, photo);
    await own('With a part', { body_part: 'knee' });
    await own('With a part of long ago', { body_part: 'tail' });
    await own('Curl');
    open();
    expect(await pictureOf(chin.name)).toBe('/library/chin-tuck.svg');
    expect(await pictureOf('With a photo')).toMatch(/^blob:/);
    expect(await pictureOf('With a part')).toBe('/library/part-knee.svg');
    expect(await pictureOf('With a part of long ago')).toBeNull();
    expect(await pictureOf('Curl')).toBeNull();
    expect(within(await card('Curl')).getByText('C')).toBeDefined();
    await tap('Change the order'); // the same pictures, smaller
    expect(await pictureOf('With a part')).toBe('/library/part-knee.svg');
  });

  it('has the name of the user’s language', async () => {
    await addReady([chin.id]);
    await saveMe({ language: 'ml' });
    open();
    const plan = await under(ml.my_plan);
    expect(plan.getByText(chin.name_ml || chin.name)).toBeDefined();
  });
});

it('shows every exercise of a long plan', async () => {
  const all = EXERCISES.slice(0, 25);
  await addReady(all.map(({ id }) => id));
  open();
  await waitFor(async () => expect(await planned()).toEqual(all.map(({ name }) => name)));
});

it('leads to more exercises', async () => {
  await own('Wrist curl');
  open();
  await tap('Add an exercise', 'link');
  expect(address()).toBe('/exercises');
});
