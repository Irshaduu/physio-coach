import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openPhone, saveMe } from '../db';
import { before, longDay, monthOf, shortDay, today } from '../text/dates';
import { address, fact, open, session, tap, under } from './test-tools';

const chart = () => screen.getByRole('img').getAttribute('aria-label');
const facts = (...names: string[]) => names.map(fact);
/** "Saturday 26 December", so many days ago. */
const day = (ago: number) => longDay(before(today(), ago), 'en');

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 26, 21) });
  await openPhone();
});
afterEach(() => vi.useRealTimers());

describe('today', () => {
  it('says what comes when there is nothing yet', async () => {
    open('/progress');
    expect(await screen.findByText('No session yet today')).toBeDefined();
    expect(screen.getByText('Your goal is one session a day.')).toBeDefined();
    expect(screen.getByText(/^After your first session/)).toBeDefined();
    expect(screen.queryByRole('img')).toBeNull();
    await tap('Go to Home', 'link');
    expect(address()).toBe('/');
  });

  it('shows one day', async () => {
    await session(0, 18);
    open('/progress');
    expect((await under('1 of 1 session today')).getByText('90%')).toBeDefined();
    expect(chart()).toMatch(/^Score on .+: 90%$/);
    expect(facts('day in a row', 'active day', 'Average', 'Good days')).toEqual([
      ...['1', '1'],
      ...['90%', '100%'],
    ]);
    expect(screen.getByText(/8:00.*: 18 of 20 times/)).toBeDefined();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('follows a goal of three sessions', async () => {
    await saveMe({ daily_goal: 3 });
    await session(0, 20, { hour: 8, goal: 3 });
    await session(0, 10, { hour: 12, goal: 3 });
    open('/progress');
    expect((await under('2 of 3 sessions today')).getByText('50%')).toBeDefined();
    expect(screen.getByText(/morning, afternoon and evening/)).toBeDefined();
    // Each session of the day on its own.
    const history = await under('History');
    expect(history.getByText(/: 20 of 20 times$/).parentElement?.textContent).toMatch(/100%$/);
    expect(history.getByText(/: 10 of 20 times$/).parentElement?.textContent).toMatch(/50%$/);
  });

  it('counts two sessions of one morning as one, as the score does', async () => {
    await saveMe({ daily_goal: 2 });
    await session(0, 20, { hour: 8, goal: 2 });
    await session(0, 20, { hour: 9, goal: 2 });
    open('/progress');
    expect((await under('1 of 2 sessions today')).getByText('50%')).toBeDefined();
    expect(screen.getByText(/at two of these times/)).toBeDefined();
  });

  it('never says that a session at night is not there', async () => {
    await session(0, 20, { hour: 2 });
    open('/progress');
    expect(await screen.findByText(/^Your session is saved/)).toBeDefined();
    expect(screen.queryByText('No session yet today')).toBeNull();
  });
});

it('counts the days in a row, and starts again after a missed day', async () => {
  for (const ago of [0, 1, 2, 4, 5, 6, 7]) await session(ago, 20);
  open('/progress');
  await under('1 of 1 session today');
  expect(facts('days in a row', 'active days')).toEqual(['3', '7']);
});

it('shows 400 days: the last month first, older ones on request', async () => {
  await Promise.all(Array.from({ length: 400 }, (_, ago) => session(ago, ago < 30 ? 20 : 10)));
  open('/progress');
  await waitFor(() => expect(chart()).toMatch(/^Scores of 30 days, from 100% on/));
  expect(fact('Good days')).toBe('100%');
  const history = await under('History');
  await waitFor(() => expect(history.getAllByRole('listitem')).toHaveLength(30));
  await tap('All days', 'radio');
  expect(chart()).toMatch(/^Scores of 400 days, from 50% on .+ to 100% on/);
  expect(facts('active days', 'days in a row')).toEqual(['400', '400']);
  await tap('Show older days');
  expect(history.getAllByRole('listitem')).toHaveLength(60);
  fireEvent.pointerMove(screen.getByRole('img'), { clientX: 9999 }); // the mouse stays there
  await tap('Last 30 days', 'radio');
  expect(chart()).toMatch(/^Scores of 30 days/);
});

it('the chart says the score of the day that somebody points at', async () => {
  await session(9, 5);
  await session(0, 20);
  open('/progress');
  const words = [shortDay(before(today(), 9), 'en'), shortDay(today(), 'en')];
  await waitFor(() =>
    expect(chart()).toBe(`Scores of 2 days, from 25% on ${words[0]} to 100% on ${words[1]}`),
  );
  const picture = screen.getByRole('img');
  const label = () => picture.parentElement?.querySelector('p')?.textContent;
  fireEvent.pointerMove(picture, { clientX: 0 });
  expect(label()).toBe(`25%${day(9)}`);
  fireEvent.pointerDown(picture, { clientX: 190 });
  expect(label()).toBe(`100%${day(0)}`);
  fireEvent.pointerLeave(picture);
  expect(label()).toBeUndefined();
});

describe('the calendar', () => {
  const month = (date: string) => under(monthOf(date, 'en'));
  const off = (name: string) =>
    screen.getByRole('button', { name }).getAttribute('aria-disabled') === 'true';

  it('shows this month, with the score of each day up to today', async () => {
    await session(1, 18);
    open('/progress');
    const december = (await month('2026-12-01')).getAllByRole('listitem');
    expect(december).toHaveLength(31);
    expect(december[24]?.textContent).toBe(`25${day(1)}: 90%`);
    expect(december[25]?.textContent).toBe(`26${day(0)}: no session`);
    expect(december[26]?.textContent).toBe('27'); // nobody has missed tomorrow
    // The week begins on Monday, and the first of December 2026 is a Tuesday.
    expect(december[0]?.style.gridColumnStart).toBe('2');
  });

  it('goes back with every tap, also with quick ones', async () => {
    await session(100, 20); // in September
    open('/progress');
    await month('2026-12-01');
    const back = screen.getByRole('button', { name: 'The month before' });
    for (const detail of [1, 2, 3]) fireEvent.click(back, { detail, clientX: 100, clientY: 300 });
    await month('2026-09-01');
  });

  it('goes back to the month of the first session, and no further', async () => {
    await session(0, 20);
    await session(40, 10); // 16 November
    open('/progress');
    await month('2026-12-01');
    expect([off('The month before'), off('The month after')]).toEqual([false, true]);
    await tap('The month after');
    await month('2026-12-01');
    await tap('The month before');
    const november = (await month('2026-11-01')).getAllByRole('listitem');
    expect(november).toHaveLength(30);
    expect(november[0]?.style.gridColumnStart).toBe('7'); // a Sunday
    expect(november[15]?.textContent).toBe(`16${day(40)}: 50%`);
    expect([off('The month before'), off('The month after')]).toEqual([true, false]);
    await tap('The month before');
    await month('2026-11-01');
    await tap('The month after');
    await month('2026-12-01');
  });
});
