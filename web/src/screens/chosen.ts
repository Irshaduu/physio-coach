import type { Numbers } from '../api/types';
import { addReady } from '../db';

/** Numbers that somebody changed on the page of an exercise: for when it comes into the plan. */
export const chosen = new Map<string, Numbers>();

/** Puts exercises of the library into the plan, with the numbers that somebody chose for them. */
export const addToPlan = (ids: string[]): void => void addReady(ids, chosen);
