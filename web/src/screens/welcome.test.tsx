import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openPhone, saveMe } from '../db';
import { ml } from '../text/ml';
import { address, open, own, tap, under } from './test-tools';

const TITLE = 'Your physio exercises, counted out loud';

beforeEach(openPhone);
afterEach(() => vi.useRealTimers());

it('says what the app does, in three steps', async () => {
  open();
  expect(await screen.findByRole('heading', { level: 1, name: TITLE })).toBeDefined();
  const steps = (await under('How it works')).getAllByRole('listitem');
  expect(steps.map((step) => within(step).getByRole('strong').textContent)).toEqual([
    '1. Choose',
    '2. Press Start',
    '3. See how far you are',
  ]);
  for (const promise of ['Free', 'No sign-up', 'Works without internet']) {
    expect(screen.getByText(promise)).toBeDefined();
  }
});

it.each([
  ['Choose my exercises', '/exercises'],
  ['Make my own exercise', '/new'],
  ['I have an account', '/sign-in'],
])('"%s" opens %s', async (name, place) => {
  open();
  await tap(name, 'link');
  expect(address()).toBe(place);
});

it('is not shown while the plan is still being read', async () => {
  await own('Wrist curl');
  open();
  expect(screen.queryByRole('heading')).toBeNull();
  expect(await screen.findByRole('heading', { name: 'Wrist curl' })).toBeDefined();
  expect(screen.queryByRole('heading', { name: TITLE })).toBeNull();
});

it('changes the language at once', async () => {
  open();
  await tap('മലയാളം', 'radio');
  expect(await screen.findByRole('link', { name: ml.welcome_choose })).toBeDefined();
  await saveMe({ language: 'en' });
  expect(await screen.findByRole('link', { name: 'Choose my exercises' })).toBeDefined();
});

it('counts as in a real session: up while holding, down while relaxing, and not for ever', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
  open();
  /** The word below the coach, and the number beside it. */
  const now = () => {
    const word = screen.getByText(/^(Hold|Relax)$/);
    return `${word.textContent} ${word.parentElement?.textContent?.match(/\d+/)?.[0]}`;
  };
  const second = () => act(() => vi.advanceTimersByTimeAsync(1000));
  await screen.findByText('Relax');
  for (let wait = 0; wait < 3 && now() !== 'Hold 1'; wait++) await second();
  const heard = [now()];
  while (heard.length < 9) {
    await second();
    heard.push(now());
  }
  expect(heard).toEqual([
    ...['Hold 1', 'Hold 2', 'Hold 3', 'Hold 4', 'Hold 5'],
    ...['Relax 3', 'Relax 2', 'Relax 1', 'Hold 1'],
  ]);
  for (let more = 0; more < 40; more++) await second();
  const last = now();
  await second();
  await second();
  expect(now()).toBe(last);
});
