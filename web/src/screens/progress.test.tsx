import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SessionTotal } from '../api/types';
import { openPhone, saveMe, saveSession } from '../db';
import { newId } from '../id';
import { open, tap } from './test-tools';

/** A session so many days ago, at an hour of the phone's own clock. */
async function session(daysAgo: number, done: number, { hour = 8, goal = 1 } = {}) {
  const start = new Date();
  start.setDate(start.getDate() - daysAgo);
  start.setHours(hour, 0, 0, 0);
  await saveSession(newId(), {
    started_at: start.toISOString(),
    ended_at: new Date(start.getTime() + 60_000).toISOString(),
    utc_offset_minutes: -start.getTimezoneOffset(),
    status: 'finished',
    daily_goal: goal as SessionTotal['daily_goal'],
    items: [{ workout_id: null, name: 'Curl', target_reps: 20, hold_seconds: 10, done_reps: done }],
  });
}
const chart = () => screen.getByRole('img').getAttribute('aria-label');
const fact = (name: string) =>
  within(screen.getByText(name).parentElement as HTMLElement).getByRole('definition').textContent;

beforeEach(openPhone);

describe('progress', () => {
  it('says what comes when there is nothing yet', async () => {
    open('/progress');
    expect(await screen.findByText('No session yet today')).toBeDefined();
    expect(screen.getByText('Your goal is one session a day.')).toBeDefined();
    expect(screen.getByText(/^After your first session/)).toBeDefined();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('shows one day', async () => {
    await session(0, 18);
    open('/progress');
    expect(await screen.findByText('1 of 1 session done')).toBeDefined();
    expect(screen.getByText('Today: 90%')).toBeDefined();
    expect(chart()).toMatch(/^Score on .+: 90%$/);
    expect([fact('Active days'), fact('Average'), fact('Good days')]).toEqual(['1', '90%', '100%']);
    expect(screen.getByText(/8:00.*: 18 of 20 times/)).toBeDefined();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('follows a goal of three sessions', async () => {
    await saveMe({ daily_goal: 3 });
    await session(0, 20, { hour: 8, goal: 3 });
    await session(0, 10, { hour: 12, goal: 3 });
    open('/progress');
    expect(await screen.findByText('2 of 3 sessions done')).toBeDefined();
    expect(screen.getByText('Today: 50%')).toBeDefined();
    expect(screen.getByText(/morning, afternoon and evening/)).toBeDefined();
    expect(screen.getByText('100%')).toBeDefined(); // each session of the day on its own
  });

  it('counts two sessions of one morning as one, as the score does', async () => {
    await saveMe({ daily_goal: 2 });
    await session(0, 20, { hour: 8, goal: 2 });
    await session(0, 20, { hour: 9, goal: 2 });
    open('/progress');
    expect(await screen.findByText('1 of 2 sessions done')).toBeDefined();
    expect(screen.getByText('Today: 50%')).toBeDefined();
    expect(screen.getByText(/at two of these times/)).toBeDefined();
  });

  it('never says that a session at night is not there', async () => {
    await session(0, 20, { hour: 2 });
    open('/progress');
    expect(await screen.findByText(/^Your session is saved/)).toBeDefined();
    expect(screen.queryByText('No session yet today')).toBeNull();
  });

  it('shows 400 days: the last month first, older ones on request', async () => {
    await Promise.all(Array.from({ length: 400 }, (_, ago) => session(ago, ago < 30 ? 20 : 10)));
    open('/progress');
    await waitFor(() => expect(chart()).toMatch(/^Scores of 30 days, from 100% on/));
    expect(fact('Good days')).toBe('100%');
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(30));
    await tap('All days', 'radio');
    expect(chart()).toMatch(/^Scores of 400 days, from 50% on .+ to 100% on/);
    expect(fact('Active days')).toBe('400');
    await tap('Show older days');
    expect(screen.getAllByRole('listitem')).toHaveLength(60);
  });
});
