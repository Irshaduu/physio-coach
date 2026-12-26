/** The only place where scores are worked out. */
import type { SessionTotal } from '../api/types';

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

export function sessionScore({ done, target }: { done: number; target: number }): number {
  return target > 0 ? Math.min(100, round((done / target) * 100)) : 0;
}

/** One entry for each day with a session, oldest first. */
export function days(sessions: SessionTotal[]): Day[] {
  const byDate = new Map<string, SessionTotal[]>();
  const inOrder = [...sessions].sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at));
  for (const session of inOrder) {
    const { date } = localStart(session);
    byDate.set(date, [...(byDate.get(date) ?? []), session]);
  }
  return [...byDate]
    .map(([date, sessions]) => {
      const goal = sessions.at(-1)?.daily_goal ?? 1;
      const parts = new Set(sessions.map((each) => partOfDay(localStart(each).hour)));
      parts.delete(null);
      return { date, goal, parts: parts.size, sessions, score: dayScore(sessions, goal) };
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

/** The best session of each part of the day; of those, as many as the goal. A missing one is 0. */
function dayScore(sessions: SessionTotal[], goal: number): number {
  const best = [0, 0, 0];
  for (const session of sessions) {
    const part = partOfDay(localStart(session).hour);
    if (part !== null) best[part] = Math.max(best[part] ?? 0, sessionScore(session));
  }
  const counted = best.sort((a, b) => b - a).slice(0, goal);
  return round(counted.reduce((sum, score) => sum + score, 0) / goal);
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
