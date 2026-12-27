import type { ListEntry } from '../db';
import { buildCues, type Cue, type Item, type Run } from '../engine';
import { exerciseOf } from '../library';

const OLD_BREAK = 60; // in sessions that were started before people could choose it

/** The list as the engine wants it. */
export function itemsOf(list: ListEntry[]): Item[] {
  return list.map(({ workout, reps, hold_seconds, rest_seconds, both_sides }) => ({
    workout_id: workout.id,
    name: workout.name,
    description: workout.description,
    body_part: workout.body_part,
    reps,
    hold_seconds,
    rest_seconds,
    both_sides,
    moves: exerciseOf(workout.id)?.moves,
  }));
}

export function stepsOf(
  items: Item[],
  { first_session: firstSession = false, break_seconds: breakSeconds = OLD_BREAK }: Partial<Run>,
): Cue[] {
  const pick = (count: number) => Math.floor(Math.random() * count);
  return buildCues(items, { breakSeconds, firstSession, pick });
}

/**
 * Where to go on after the app was closed or left. A rep that was cut off starts again, the coach
 * says again that it is the other side, and nobody has to rest a second time.
 */
export function comeBackTo(cues: Cue[], index: number): number {
  const left = cues[index];
  if (!left) return 0;
  if (left.phase === 'hold') {
    return cues.findIndex(
      ({ phase, item, side, rep }) =>
        phase === 'ready' && item === left.item && side === left.side && rep === left.rep,
    );
  }
  if (left.phase === 'switch') {
    return cues.findIndex(({ phase, item }) => phase === 'switch' && item === left.item);
  }
  return cues.findIndex(({ phase }, at) => at >= index && phase !== 'relax' && phase !== 'break');
}
