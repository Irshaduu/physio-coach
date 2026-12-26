/** The only place where scores are worked out. */
import type { SessionTotal } from '../api/types';
import { notBuilt } from '../not-built';

export type Day = {
  date: string; // the user's own date, 2026-12-26
  score: number; // 0 to 100
  goal: 1 | 2 | 3;
  sessions: SessionTotal[];
};

export type Summary = { active: number; average: number; good: number }; // good: percent of days

export function sessionScore(_session: { done: number; target: number }): number {
  return notBuilt('sessionScore');
}

/** One entry for each day with a session, oldest first. */
export function days(_sessions: SessionTotal[]): Day[] {
  return notBuilt('days');
}

export function summary(_days: Day[]): Summary {
  return notBuilt('summary');
}
