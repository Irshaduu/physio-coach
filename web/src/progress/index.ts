/** The only place where scores are worked out. */
import type { SessionTotal } from '../api/types';
import { before } from '../text/dates';

export type Day = {
  date: string; // the user's own date, 2026-12-26
  score: number; // 0 to 100
  goal: 1 | 2 | 3;
  parts: number; // of morning, afternoon and evening: how many have a session
  sessions: SessionTotal[];
};

export type Summary = { active: number; average: number; good: number }; // good: percent of days

export const GOOD = 70;

/** Exactly half goes to the even number, as in the first version, so old days keep their scores. */
function round(value: number): number {
  const down = Math.floor(value);
  return value - down === 0.5 && down % 2 === 0 ? down : Math.round(value);
}

/** One of 200 times is not nothing. */
const percent = (value: number) => (value > 0 ? Math.max(1, round(value)) : 0);

export function sessionScore({ done, target }: { done: number; target: number }): number {
  return target > 0 ? Math.min(100, percent((done / target) * 100)) : 0;
}

/** One entry for each day with a session, oldest first. */
export function days(sessions: SessionTotal[]): Day[] {
  const byDate = new Map<string, { sessions: SessionTotal[]; best: (number | null)[] }>();
  const inOrder = [...sessions].sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at));
  for (const session of inOrder) {
    const { date, hour } = localStart(session);
    const day = byDate.get(date) ?? { sessions: [], best: [null, null, null] };
    byDate.set(date, day);
    day.sessions.push(session);
    const part = partOfDay(hour);
    if (part !== null) day.best[part] = Math.max(day.best[part] ?? 0, sessionScore(session));
  }
  return [...byDate]
    .map(([date, { sessions, best }]) => {
      const goal = sessions.at(-1)?.daily_goal ?? 1;
      const done = best.filter((score) => score !== null);
      return { date, goal, parts: done.length, sessions, score: dayScore(done, goal) };
    })
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function summary(days: Day[]): Summary {
  if (!days.length) return { active: 0, average: 0, good: 0 };
  const total = days.reduce((sum, day) => sum + day.score, 0);
  const good = days.filter((day) => day.score >= GOOD).length;
  return {
    active: days.length,
    average: Math.round(total / days.length),
    good: Math.round((good / days.length) * 100),
  };
}

/** How many days in a row have a session, up to today. A day that is not over yet breaks nothing. */
export function streak(dates: string[], today: string): number {
  const all = new Set(dates);
  const first = all.has(today) ? 0 : 1;
  let count = 0;
  while (all.has(before(today, first + count))) count++;
  return count;
}

/** `best`: of each part of the day. As many as the goal count, and a missing one is 0. */
function dayScore(best: number[], goal: number): number {
  const counted = best.sort((a, b) => b - a).slice(0, goal);
  return percent(counted.reduce((sum, score) => sum + score, 0) / goal);
}

/** Morning, afternoon, evening. Before 4 at night a session is listed but not scored. */
function partOfDay(hour: number): 0 | 1 | 2 | null {
  if (hour < 4) return null;
  if (hour < 11) return 0;
  return hour < 18 ? 1 : 2;
}

/** The date and hour on the user's own clock when the session started. */
function localStart(session: SessionTotal): { date: string; hour: number } {
  const local = new Date(Date.parse(session.started_at) + session.utc_offset_minutes * 60_000);
  return { date: local.toISOString().slice(0, 10), hour: local.getUTCHours() };
}
