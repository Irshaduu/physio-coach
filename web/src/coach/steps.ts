import type { ListEntry } from '../db';
import { buildCues, type Cue, type Item } from '../engine';

const BREAK_SECONDS = 60;

/** The list as the engine wants it. */
export function itemsOf(list: ListEntry[]): Item[] {
  return list.map(({ workout, reps, hold_seconds, rest_seconds }) => ({
    workout_id: workout.id,
    name: workout.name,
    description: workout.description,
    body_part: workout.body_part,
    reps,
    hold_seconds,
    rest_seconds,
  }));
}

export function stepsOf(items: Item[], firstSession = false): Cue[] {
  const pick = (count: number) => Math.floor(Math.random() * count);
  return buildCues(items, { breakSeconds: BREAK_SECONDS, firstSession, pick });
}

/**
 * Where to go on after the app was closed or left. A rep that was cut off starts again, and
 * nobody has to rest a second time.
 */
export function comeBackTo(cues: Cue[], index: number): number {
  const left = cues[index];
  if (!left) return 0;
  if (left.phase === 'hold') {
    return cues.findIndex(
      ({ phase, item, rep }) => phase === 'ready' && item === left.item && rep === left.rep,
    );
  }
  return cues.findIndex(({ phase }, at) => at >= index && phase !== 'relax' && phase !== 'break');
}
