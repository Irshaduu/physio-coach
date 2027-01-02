import type { ListEntry } from '../db';
import { type Cue, type Item, type Phase, type Run, repsOf } from '../engine';
import { comeBackTo, itemsOf, stepsOf } from './steps';

/** An exercise that somebody wants no more counts with what was done of it. */
const onlyDone = (item: Item, reps: number): Item => ({ ...item, reps, both_sides: false });

/**
 * The plan may have changed while the session waited. What is over stays as it was, what has not
 * begun follows the plan, and the exercise in the middle goes on with its new numbers.
 */
export function followPlan(run: Run, list: ListEntry[], break_seconds: number): Run {
  const before = stepsOf(run);
  const at = before[comeBackTo(before, run.index)] as Cue;
  const reached = at.phase === 'done' ? run.items.length : at.item;
  const doneOf = new Map(run.items.map((item, index) => [item.workout_id, run.done[index] ?? 0]));
  const plan = new Map(itemsOf(list).map((item) => [item.workout_id, item]));

  const items: Item[] = [];
  const done: number[] = [];
  const keep = (item: Item) => {
    const reps = doneOf.get(item.workout_id) ?? 0;
    items.push(item);
    done.push(Math.min(reps, repsOf(item)));
    plan.delete(item.workout_id);
  };

  let middle: Item | undefined;
  for (const [index, old] of run.items.entries()) {
    const reps = run.done[index] ?? 0;
    const planned = plan.get(old.workout_id);
    if (!planned) {
      if (reps) keep(onlyDone(old, reps));
    } else if (index < reached) {
      keep(old); // also when somebody had skipped it
    } else if (index === reached) {
      // The second side gets as many times as the first one had.
      const now = at.side === 2 && planned.both_sides ? { ...planned, reps: old.reps } : planned;
      if (reps < repsOf(now)) middle = now;
      else keep(onlyDone(old, reps));
    }
  }
  const next = items.length;
  if (middle) keep(middle);
  for (const item of [...plan.values()]) keep(item);

  const after = { ...run, items, done, break_seconds };
  const steps = stepsOf(after);
  // The very first session begins with a hello. Nobody hears that again who has heard all of it.
  const hello = run.nth === 0 && at !== before[0] ? 1 : 0;
  const place = (phase: Phase, side: Cue['side'] = 1, rep = 0) =>
    steps.findIndex(
      (cue, index) =>
        index >= hello &&
        cue.item === next &&
        cue.phase === phase &&
        cue.side === side &&
        cue.rep === rep,
    );
  const places = middle
    ? // The same place. If it is gone, the first side has had enough, or there is only one side now.
      [
        place(at.phase, at.side, at.rep),
        place('switch', 2),
        place('ready', 1, 1 + (done[next] ?? 0)),
      ]
    : [place('intro')];
  return { ...after, index: places.find((index) => index >= 0) ?? steps.length - 1 };
}
