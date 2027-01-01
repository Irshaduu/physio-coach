/** Finding exercises: on the map of the body, in the row of parts, and by searching. */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addReady, goOnAsGuest, openPhone, readList, saveMe } from '../db';
import { BODY_PARTS, EXERCISES, type Exercise, type ExerciseSet, SETS } from '../library';
import { nameOf } from '../text';
import {
  address,
  backKey,
  cards,
  open,
  planned,
  ready,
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
    open('/plan');
    await tap('Add an exercise', 'link');
    fireEvent.click((await map()).getByText('Knee'));
    fireEvent.click((await row()).getByText('Hip'));
    await waitFor(() => expect(where()).toBe('?part=hip'));
    backKey();
    expect([address(), where()]).toEqual(['/exercises', '']);
    backKey();
    expect(address()).toBe('/plan');
  });

  it('takes the words along that were typed there: the back key shows the map at once', async () => {
    open('/exercises');
    fireEvent.click((await map()).getByText('Knee'));
    await type('Search', 'towel');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'All' })).toBeNull());
    backKey();
    expect(where()).toBe('');
    expect(screen.getByLabelText<HTMLInputElement>('Search').value).toBe('');
    await waitFor(() => expect(screen.getAllByText(/^See all/)).toHaveLength(BODY_PARTS.length));
  });

  it('leads to Home from there in one go, and nothing of the way stays behind it', async () => {
    await addReady([chin.id]);
    open('/progress');
    await tap('Home', 'link');
    await tap('My plan', 'link');
    await tap('Add an exercise', 'link');
    fireEvent.click((await map()).getByText('Neck'));
    await tap(`Add to my plan: ${turn.name}`);
    await tap('OK, 2 exercises');
    await waitFor(() => expect(address()).toBe('/'));
    expect(await planned()).toHaveLength(2);
    backKey();
    expect(address()).toBe('/progress'); // where somebody was before Home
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

  it.each([
    ['its name', chin.name, [chin]],
    ['what physiotherapists call it', chin.also, [chin]],
    ['a thing that it needs', 'towel', towels],
    ['a part of the body', 'neck', ofPart('neck')],
  ])('finds an exercise by %s', async (_, words, wanted) => {
    open('/exercises?part=hip');
    await type('Search', ` ${words} `);
    await waitFor(() => expect(cards()).toEqual(expect.arrayContaining(names(wanted))));
    expect(cards().length).toBeLessThan(EXERCISES.length / 2);
    expect(screen.getByText(new RegExp(`^${cards().length} exercises?$`))).toBeDefined();
  });

  it('finds an exercise by a word of the language of the app, and still by an English one', async () => {
    await saveMe({ language: 'ml' });
    open('/exercises');
    for (const word of ['തോർത്ത്', 'towel']) {
      fireEvent.change(await screen.findByLabelText('തിരയാം'), { target: { value: word } });
      const wanted = towels.map((each) => nameOf(each, 'ml'));
      await waitFor(() => expect(cards()).toEqual(expect.arrayContaining(wanted)));
      expect(cards().length).toBeLessThan(EXERCISES.length / 2);
    }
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
