/** The whole app on a phone that has cut it off from its tables, as it can happen while it is asleep. */
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app';
import { addReady, goOnAsGuest, openPhone } from './db';
import { db } from './db/schema';
import { ready, tap, type } from './screens/test-tools';

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const lost = () => new DOMException('The connection was lost', 'UnknownError');

beforeEach(async () => {
  history.replaceState(null, '', '/');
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
    expect(await screen.findByRole('button', { name: 'Start' })).toBeDefined();
  });

  it('so does the first page of all', async () => {
    const wakeUp = sleep();
    render(<App />);
    await pass(500);
    wakeUp();
    await pass(1500);
    expect(await screen.findByRole('button', { name: 'Start without an account' })).toBeDefined();
  });
});

const damaged = () => {
  throw new DOMException('This value is damaged', 'DataError');
};

const noPlan = () => vi.spyOn(db.list, 'orderBy').mockImplementation(damaged);

it.each([
  ['/', noPlan],
  ['/plan', noPlan],
  ['/workouts/mine', noPlan],
  ['/progress', () => vi.spyOn(db.sessions, 'orderBy').mockImplementation(damaged)],
  ['/me', () => vi.spyOn(db.settings, 'get').mockImplementation(damaged)],
])(
  'a page that can never be read says so after a while, and has a way on: %s',
  async (page, damage) => {
    vi.spyOn(console, 'error').mockImplementation(() => {}); // React writes it there, too
    await goOnAsGuest();
    damage();
    history.replaceState(null, '', page);
    render(<App />);
    const broken = () => screen.queryByRole('heading', { name: 'Something went wrong' });
    await pass(3000);
    expect(broken()).toBeNull();
    await pass(3000);
    await waitFor(() => expect(broken()).not.toBeNull());
    expect(screen.getByRole('button', { name: 'Go to Home' })).toBeDefined();
  },
);

describe('what only helps is missing, and the page stays', () => {
  beforeEach(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await addReady([ready('chin-tuck').id]);
  });

  it('on Home, when the old sessions cannot be read', async () => {
    vi.spyOn(db.sessions, 'orderBy').mockImplementation(damaged);
    render(<App />);
    await screen.findByRole('button', { name: 'Start' });
    await pass(7000);
    expect(screen.getByRole('button', { name: 'Start' })).toBeDefined();
  });

  it.each([
    ['all exercises', '/exercises?part=neck', { role: 'link', name: /^Chin tuck/ }],
    ['one exercise', `/exercises/${ready('chin-tuck').id}`, { role: 'heading', name: 'Chin tuck' }],
  ])('on the page with %s, when nothing at all can be read', async (_, page, { role, name }) => {
    vi.spyOn(db.settings, 'get').mockImplementation(damaged);
    for (const table of [db.list, db.sessions]) {
      vi.spyOn(table, 'orderBy').mockImplementation(damaged);
      vi.spyOn(table, 'count').mockImplementation(damaged);
    }
    history.replaceState(null, '', page);
    render(<App />);
    await pass(7000);
    expect(screen.getByRole(role, { name })).toBeDefined();
  });

  it("in Jessie's card, when the plan cannot be read", async () => {
    noPlan();
    history.replaceState(null, '', '/me');
    render(<App />);
    await tap('Jessie here');
    await type('Your question', 'My knee hurts');
    await tap('Ask');
    await waitFor(() => expect(document.querySelector('dialog [data-reply]')).not.toBeNull());
    await pass(7000);
    expect(document.querySelector('dialog [data-reply]')).not.toBeNull();
  });

  it("in Jessie's card, also with a warning in it", async () => {
    render(<App />);
    await screen.findByRole('button', { name: 'Start' });
    vi.spyOn(db.settings, 'get').mockRejectedValue(lost());
    await tap('Jessie here');
    await type('Your question', 'I have chest pain');
    await tap('Ask');
    const warning = () => document.querySelector('dialog [data-reply] h2');
    await waitFor(() => expect(warning()).not.toBeNull());
    await pass(7000);
    expect(warning()).not.toBeNull();
  });
});
