/** What the session screen shows for each kind of exercise. */
import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as coach from '../coach';
import { openPhone, saveMe } from '../db';
import type { Cue, Item } from '../engine';
import { ml } from '../text/ml';
import { mirrored, shown } from './test-figure';
import { item, run, two } from './test-run';
import { open, own, ready } from './test-tools';

vi.mock('../coach');
vi.mock('../figure/living', () => import('./test-figure'));

const raise = ready('straight-leg-raise');
const isReady = item(raise.name, { workout_id: raise.id });
const photo = new Blob(['photo'], { type: 'image/jpeg' });
const withOne = (one: Item) => ({ items: [item('Quad sets'), one] });

beforeEach(async () => {
  await openPhone();
  vi.mocked(coach.useOpenSession).mockReturnValue(null);
});

describe('the words', () => {
  it.each([
    ['is held', undefined, 'Hold'],
    ['goes there and back', 'back', 'Keep moving'],
    ['goes round', 'round', 'Keep moving'],
    ['goes slowly', 'slow', 'Slowly'],
  ] as const)('for an exercise that %s', (_, moves, word) => {
    run({}, {}, { items: two({ moves }) });
    open('/go');
    const words = ['Hold', 'Keep moving', 'Slowly'].filter((each) => screen.queryByText(each));
    expect(words).toEqual([word]);
  });

  it('say which side it is, and when to change', () => {
    const items = two({ reps: 10, both_sides: true });
    const count = () => screen.getByText(/^3 of 10/).textContent;
    run({ side: 1 }, {}, { items });
    const first = open('/go');
    expect(count()).toBe('3 of 10, first side');
    first.unmount();
    run({ phase: 'switch', side: 2, rep: 0, second: 4, of: 5, say: [] }, {}, { items });
    const change = open('/go');
    expect(screen.getByText('Other side')).toBeDefined();
    expect(screen.getByText('4')).toBeDefined();
    expect(screen.getByText(/^0 of 10/).textContent).toBe('0 of 10, second side');
    change.unmount();
    run({ side: 2, done: 12 }, {}, { items });
    open('/go');
    expect(count()).toBe('3 of 10, second side');
  });
});

describe('how far it is', () => {
  /** How much of each piece of the bar on top is full. */
  const bar = () =>
    [...document.querySelectorAll<HTMLElement>('[style*="scaleX"]')].map((piece) =>
      Number(piece.style.transform.replace(/[^\d.]/g, '')),
    );
  const dots = () =>
    [...document.querySelectorAll('.size-2')].map(({ className }) => {
      if (className.includes('bg-go')) return 'done';
      return className.includes('bg-current') ? 'now' : 'open';
    });

  it('stands in the bar on top, with a piece for each exercise', () => {
    run({}, { done: [20, 5] });
    const one = open('/go');
    expect(bar()).toEqual([1, 0.25]);
    one.unmount();
    run({}, { done: [20, 5] }, { items: two({ both_sides: true }) }); // 40 times in all
    open('/go');
    expect(bar()).toEqual([0.5, 0.125]);
  });

  it('stands in a dot for each time, and each side begins again', () => {
    run({}, {}, { items: two({ reps: 4 }) });
    const one = open('/go');
    expect(dots()).toEqual(['done', 'done', 'now', 'open']);
    one.unmount();
    run({ side: 2, rep: 1, done: 4 }, {}, { items: two({ reps: 4, both_sides: true }) });
    const both = open('/go');
    expect(dots()).toEqual(['now', 'open', 'open', 'open']);
    both.unmount();
    run({}, {}, { items: two({ reps: 20 }) });
    open('/go');
    expect(dots()).toEqual([]); // too many to count
  });
});

describe('what to be careful about', () => {
  const rest: Partial<Cue> = { phase: 'break', rep: 0, second: 20, of: 30, say: [] };
  const careful = () => screen.queryByText(raise.careful);

  it('can be read in the rest before the exercise', () => {
    run(rest, {}, withOne(isReady));
    open('/go');
    expect(careful()?.className).not.toContain('hidden');
  });

  it('can be read while the coach explains the exercise, before the words that he says', () => {
    const { description } = raise;
    run({ phase: 'intro', rep: 0, second: 0 }, {}, withOne({ ...isReady, description }));
    open('/go');
    const words = screen.getByText(description);
    const order = careful()?.compareDocumentPosition(words) ?? 0;
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('comes back whenever somebody pauses, with how to do it', () => {
    const { description } = raise;
    run({}, { status: 'paused' }, withOne({ ...isReady, description }));
    open('/go');
    expect(screen.getByText('Paused')).toBeDefined();
    expect(screen.getByText('3 of 20')).toBeDefined();
    expect(screen.getByText(description)).toBeDefined();
    expect(careful()).not.toBeNull();
  });

  it('stays there while somebody pauses to read it, with the description', () => {
    const { description } = raise;
    const paused = { status: 'paused' } as const;
    run({ phase: 'intro', rep: 0, second: 0 }, paused, withOne({ ...isReady, description }));
    const intro = open('/go');
    expect(screen.getByText('Paused')).toBeDefined();
    expect(screen.getByText(description)).toBeDefined();
    expect(careful()).not.toBeNull();
    intro.unmount();
    run(rest, paused, withOne(isReady));
    open('/go');
    expect(careful()).not.toBeNull();
  });

  it('is not there while somebody does it, nor for an own exercise', () => {
    run({}, {}, withOne(isReady));
    const hold = open('/go');
    expect(careful()).toBeNull();
    hold.unmount();
    run(rest, {}, { items: two() });
    const { container } = open('/go');
    expect(container.querySelector('.text-left .text-amber')).toBeNull();
  });
});

describe('the seconds', () => {
  /** How many pieces of light are around the coach. */
  const lit = () =>
    (document.querySelector('.stroke-current')?.getAttribute('stroke-dasharray')?.split(' ')
      .length ?? 0) / 2;
  const count = () => document.querySelector('.text-count')?.textContent;

  it('stand beside the word and never on the coach, who has a light for each', () => {
    run({ second: 7 });
    open('/go');
    expect(count()).toBe('7');
    expect(document.querySelector('.stage')?.textContent).not.toContain('7');
    expect(lit()).toBe(7);
  });

  it.each(['relax', 'switch', 'break'] as const)('go down, from all of them on: %s', (phase) => {
    run({ phase, second: 0, of: 5, wait: 'voice', say: [] });
    const word = open('/go');
    expect(count()).toBe('');
    expect(lit()).toBe(5);
    word.unmount();
    run({ phase, second: 2, of: 5, say: [] });
    open('/go');
    expect(count()).toBe('2');
    expect(lit()).toBe(2);
  });

  it('go up from none while the word is said', () => {
    run({ second: 0, wait: 'voice' });
    open('/go');
    expect(lit()).toBe(0);
  });

  it('have three digits in a smaller size', () => {
    run({ second: 101, of: 120 }, {}, { items: two({ hold_seconds: 120 }) });
    open('/go');
    expect(screen.getByText('101').className).toContain('count-long');
    expect(document.querySelector('.text-count')).toBeNull();
  });

  it('keep the same place from the first to the last, also where fewer are counted', () => {
    const place = () => document.querySelector<HTMLElement>('.text-count')?.style.minWidth;
    run({ second: 9 });
    const nine = open('/go');
    const wide = place();
    expect(wide).toMatch(/^1\.2/); // two digits
    nine.unmount();
    run({ phase: 'relax', second: 3, of: 5, say: [] });
    open('/go');
    expect(place()).toBe(wide);
  });
});

describe('the picture', () => {
  it.each([
    ['intro', 'show'],
    ['ready', 'rest'],
    ['hold', 'hold'],
    ['relax', 'rest'],
    ['switch', 'rest'],
    ['break', 'show'],
  ] as const)('of a ready-made exercise moves with the voice: %s', (phase, act) => {
    run({ phase }, {}, withOne(isReady));
    open('/go');
    expect(shown()).toBe(`straight-leg-raise: ${act}`);
    expect(mirrored()).toBe(false);
  });

  it('rests during a pause, and is in a mirror for the second side', () => {
    run({ side: 2 }, {}, withOne(isReady));
    const second = open('/go');
    expect(shown()).toBe('straight-leg-raise: hold');
    expect(mirrored()).toBe(true);
    second.unmount();
    run({}, { status: 'paused' }, withOne(isReady));
    open('/go');
    expect(shown()).toBe('straight-leg-raise: rest');
  });

  it('of an own exercise is its photo', async () => {
    const workout_id = await own('Arm curl', { body_part: 'elbow' }, photo);
    run({}, {}, withOne(item('Arm curl', { workout_id, body_part: 'elbow' })));
    const { container } = open('/go');
    await waitFor(() =>
      expect(container.querySelector('img')?.getAttribute('src')).toMatch(/^blob:/),
    );
    expect(shown()).toBeNull();
    expect(screen.getByText('7')).toBeDefined(); // the number is still there, on the photo
  });

  it('of an own exercise without a photo is its part of the body', async () => {
    const workout_id = await own('Arm curl', { body_part: 'elbow' });
    run({}, {}, withOne(item('Arm curl', { workout_id, body_part: 'elbow' })));
    const { container } = open('/go');
    await waitFor(() => expect(shown()).toBe('elbow: hold'));
    expect(container.querySelector('img')).toBeNull();
  });

  it('of an own exercise without both is its first letter', async () => {
    const workout_id = await own('Arm curl');
    run({}, {}, withOne(item('Arm curl', { workout_id })));
    open('/go');
    expect(await screen.findByText('A')).toBeDefined();
    expect(shown()).toBeNull();
  });
});

it('speaks Malayalam', async () => {
  await saveMe({ language: 'ml' });
  run({ phase: 'break', side: 1, rep: 0, second: 20, of: 30, say: [] }, {}, withOne(isReady));
  const rest = open('/go');
  expect(await screen.findByText(ml.rest)).toBeDefined();
  expect(screen.getByText(raise.careful_ml)).toBeDefined();
  rest.unmount();
  run({ side: 2 }, {}, withOne({ ...isReady, both_sides: true }));
  open('/go');
  expect(screen.getByText(ml.hold)).toBeDefined();
  expect(screen.getByText(new RegExp(`${ml.side_of(2)}$`))).toBeDefined();
});
