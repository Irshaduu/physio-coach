import type { Numbers } from '../api/types';
import { addReady, onForget } from '../db';
import { newest } from './plan-picture';

/** Numbers that somebody changed on the page of an exercise: for when it comes into the plan. */
export const chosen = new Map<string, Numbers>();
onForget(() => chosen.clear()); // the next person has other ones

/** Puts exercises of the library into the plan, with the numbers that somebody chose for them. */
export function addToPlan(ids: string[]): Promise<void> {
  newest.id = ids[0] ?? null;
  return addReady(ids, chosen);
}
