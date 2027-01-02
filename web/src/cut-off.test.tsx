/** The whole app on a phone that has cut it off from its tables, as it can happen while it is asleep. */
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app';
import { addReady, goOnAsGuest, openPhone } from './db';
import { db } from './db/schema';
import { ready } from './screens/test-tools';

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const lost = () => new DOMException('The connection was lost', 'UnknownError');

beforeEach(async () => {
  await openPhone();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
});
afterEach(() => vi.useRealTimers());

describe('for a moment', () => {
  /** Nothing can be read from the settings, until the phone is awake again. */
  function sleep() {
    const get = vi.spyOn(db.settings, 'get').mockRejectedValue(lost());
    return () => get.mockRestore();
  }

  it('Home comes by itself', async () => {
    await addReady([ready('chin-tuck').id]);
    const wakeUp = sleep();
    render(<App />);
    await pass(500);
    wakeUp();
    await pass(1500);
    expect(screen.getByRole('button', { name: 'Start' })).toBeDefined();
  });

  it('so does the first page of all', async () => {
    const wakeUp = sleep();
    render(<App />);
    await pass(500);
    wakeUp();
    await pass(1500);
    expect(screen.getByRole('button', { name: 'Start without an account' })).toBeDefined();
  });
});

it('a page that can never be read says so after a while, and has a way on', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {}); // React writes it there, too
  await goOnAsGuest();
  vi.spyOn(db.list, 'orderBy').mockImplementation(() => {
    throw new DOMException('This value is damaged', 'DataError');
  });
  render(<App />);
  const broken = () => screen.queryByRole('heading', { name: 'Something went wrong' });
  await pass(3000);
  expect(broken()).toBeNull();
  await pass(3000);
  await waitFor(() => expect(broken()).not.toBeNull());
  expect(screen.getByRole('button', { name: 'Go to Home' })).toBeDefined();
});
