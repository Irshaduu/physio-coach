/** My plan: everything that can be changed about it. */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as coach from '../coach';
import { addReady, goOnAsGuest, openPhone, readList, saveMe } from '../db';
import { EXERCISES } from '../library';
import { nameOf } from '../text';
import { screens as ml } from '../text/ml/screens';
import { waits } from './test-run';
import { address, open, own, ready, tap } from './test-tools';

vi.mock('../coach', { spy: true });

const chin = ready('chin-tuck');
const photo = new Blob(['photo'], { type: 'image/jpeg' });

/** The names on the cards, from the first to the last. */
const names = () =>
  screen.getAllByRole('listitem').map((card) => within(card).getByRole('strong').textContent);
const inOrder = (order: string[]) => waitFor(() => expect(names()).toEqual(order));
/** The card of an exercise. */
const card = async (name: string) =>
  (await screen.findByText(name, { selector: 'strong' })).closest('li') as HTMLElement;
const pictureOf = async (name: string) =>
  (await card(name)).querySelector('img')?.getAttribute('src') ?? null;

beforeEach(async () => {
  waits(null);
  vi.mocked(coach.continueSession).mockResolvedValue();
  await openPhone();
});

describe('the order', () => {
  beforeEach(async () => {
    for (const name of ['One', 'Two', 'Three']) await own(name);
    open('/plan');
    await card('Three');
  });

  it('changes one place at a time, and is kept', async () => {
    await tap('Up: Three');
    await inOrder(['One', 'Three', 'Two']);
    await tap('Up: Three');
    await inOrder(['Three', 'One', 'Two']);
    await tap('Down: Three');
    await inOrder(['One', 'Three', 'Two']);
    expect((await readList()).map(({ workout }) => workout.name)).toEqual(['One', 'Three', 'Two']);
  });

  it('changes with every tap, also with quick ones', async () => {
    const down = screen.getByRole('button', { name: 'Down: One' });
    for (const detail of [1, 2]) fireEvent.click(down, { detail, clientX: 100, clientY: 300 });
    await inOrder(['Two', 'Three', 'One']);
  });

  it('ends at the first and the last place', async () => {
    const off = (name: string) =>
      screen.getByRole('button', { name }).getAttribute('aria-disabled') === 'true';
    expect(['Up: One', 'Down: One', 'Up: Three', 'Down: Three'].map(off)).toEqual([
      ...[true, false],
      ...[false, true],
    ]);
    await tap('Up: One');
    await tap('Down: Three');
    expect(names()).toEqual(['One', 'Two', 'Three']);
  });

  it('keeps the button under the finger, so the same one can be pressed again', async () => {
    const by = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
    // jsdom has no layout: every card is 150 high.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const place = [...(this.parentElement?.children ?? [])].indexOf(this);
      return new DOMRect(0, place * 150, 300, 150);
    });
    await tap('Up: Three');
    await inOrder(['One', 'Three', 'Two']);
    expect(by).toHaveBeenCalledExactlyOnceWith(0, -150);
  });
});

describe('taking out', () => {
  it('can be undone', async () => {
    await addReady([chin.id, ready('neck-turn').id]);
    open('/plan');
    await tap(`Take out: ${chin.name}`);
    expect(await screen.findByText(`Taken out: "${chin.name}"`)).toBeDefined();
    await inOrder([ready('neck-turn').name]);
    await tap('Undo');
    expect(await card(chin.name)).toBeDefined();
  });

  it('leads to Home when nothing is left, and can still be undone there', async () => {
    await goOnAsGuest();
    await addReady([chin.id]);
    open('/plan');
    await tap(`Take out: ${chin.name}`);
    await waitFor(() => expect(address()).toBe('/'));
    expect(
      await screen.findByRole('heading', { name: 'Choose your first exercises' }),
    ).toBeDefined();
    await tap('Undo');
    expect(await screen.findByRole('heading', { name: chin.name })).toBeDefined();
  });

  it('is called Delete for an own exercise, and asks first, because then it is gone', async () => {
    await own('Wrist curl');
    await own('Leg raise');
    open('/plan');
    await tap('Delete: Wrist curl');
    expect(screen.queryByRole('button', { name: /^Take out/ })).toBeNull();
    const question = screen.getByRole('dialog', { name: 'Delete "Wrist curl"?' });
    fireEvent.click(within(question).getByRole('button', { name: 'Keep it' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(names()).toEqual(['Wrist curl', 'Leg raise']);
    await tap('Delete: Wrist curl');
    await tap('Yes, delete');
    await inOrder(['Leg raise']);
    expect(await screen.findByText('Deleted: "Wrist curl"')).toBeDefined();
  });
});

describe('a card', () => {
  it('opens the steps of a ready-made exercise, and the form of an own one', async () => {
    await addReady([chin.id]);
    const id = await own('Wrist curl');
    const first = open('/plan');
    await tap(/^Wrist curl/, 'link');
    expect(address()).toBe(`/workouts/${id}`);
    first.unmount();
    open('/plan');
    await tap(new RegExp(`^${chin.name}`), 'link');
    expect(address()).toBe(`/exercises/${chin.id}`);
  });

  it('says how much, also for both sides and for exercises that move', async () => {
    const moving = EXERCISES.find(({ moves, sided }) => moves && !sided) ?? chin;
    await own('Wrist curl', { reps: 1, hold_seconds: 7 });
    await own('Leg raise', { reps: 8, hold_seconds: 6, both_sides: true });
    const numbers = { ...moving.suggested, reps: 3, hold_seconds: 30 };
    await addReady([moving.id], new Map([[moving.id, numbers]]));
    open('/plan');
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
    open('/plan');
    expect(await pictureOf(chin.name)).toBe('/library/chin-tuck.svg');
    expect(await pictureOf('With a photo')).toMatch(/^blob:/);
    expect(await pictureOf('With a part')).toBe('/library/part-knee.svg');
    expect(await pictureOf('With a part of long ago')).toBeNull();
    expect(await pictureOf('Curl')).toBeNull();
    expect(within(await card('Curl')).getByText('C')).toBeDefined();
  });

  it('has the name of the user’s language', async () => {
    await addReady([chin.id]);
    await act(() => saveMe({ language: 'ml' }));
    open('/plan');
    expect(await screen.findByRole('heading', { name: ml.my_plan })).toBeDefined();
    expect(nameOf(chin, 'ml')).not.toBe(chin.name);
    expect(await card(nameOf(chin, 'ml'))).toBeDefined();
  });
});

it('shows every exercise of a long plan', async () => {
  const all = EXERCISES.slice(0, 25);
  await addReady(all.map(({ id }) => id));
  open('/plan');
  await card(all[0]?.name ?? '');
  await inOrder(all.map(({ name }) => name));
});

describe('from here', () => {
  it('OK leads Home, and Add to the exercises', async () => {
    await own('Wrist curl');
    const first = open('/plan');
    await tap('OK');
    expect(address()).toBe('/');
    first.unmount();
    open('/plan');
    await tap('Add an exercise', 'link');
    expect(address()).toBe('/exercises');
  });

  it('a session in which nothing is left ends with one tap', async () => {
    await own('Wrist curl');
    waits({ phase: 'done', rep: 0 });
    open('/plan');
    fireEvent.click(await screen.findByRole('button', { name: 'Done Nothing is left to do.' }));
    expect(coach.continueSession).toHaveBeenCalledOnce();
  });

  it('a session that waits goes on with one tap', async () => {
    await own('Wrist curl');
    waits();
    open('/plan');
    expect(screen.queryByRole('button', { name: 'OK' })).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Continue 3 of 20 Wrist curl' }));
    expect(coach.continueSession).toHaveBeenCalledOnce();
    await waitFor(() => expect(address()).toBe('/go'));
  });

  it('a session that could not go on goes on with the next tap', async () => {
    vi.mocked(coach.continueSession).mockRejectedValueOnce(new Error('no connection'));
    await own('Wrist curl');
    waits();
    open('/plan');
    const bar = await screen.findByRole('button', { name: /^Continue/ });
    await act(async () => void fireEvent.click(bar));
    expect(address()).toBe('/plan');
    fireEvent.click(bar);
    await waitFor(() => expect(address()).toBe('/go'));
  });
});
