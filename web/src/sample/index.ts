/** Made-up examples for `npm run sample`. Never part of the real app. */
import {
  addReady,
  openPhone,
  READY,
  STARTING_NUMBERS,
  saveMe,
  saveSession,
  saveWorkout,
} from '../db';
import { db } from '../db/schema';
import { newId } from '../id';

const DAY = 24 * 60 * 60 * 1000;
const DONE = [8, 11, 0, 14, 13, 17, 20, 16, 20, 19]; // of 20, one for each of the last ten days

/** Fills an empty phone: a name, five workouts and ten days of history. */
export async function fillPhone(): Promise<void> {
  if (await db.workouts.count()) return;
  await openPhone();
  await saveMe({ name: 'Asha' });
  await addReady(READY.slice(0, 3).map((workout) => workout.id));
  for (const [name, description] of [
    ['Wrist curl', 'Rest your arm on the table. Lift the ball slowly, then lower it.'],
    ['Finger stretch', ''],
  ] as const) {
    await saveWorkout({ id: newId(), name, description, ...STARTING_NUMBERS });
  }

  const today = new Date().setHours(7, 30, 0, 0);
  for (const [index, done_reps] of DONE.entries()) {
    if (!done_reps) continue;
    const start = new Date(today - (DONE.length - index) * DAY);
    await saveSession(newId(), {
      started_at: start.toISOString(),
      utc_offset_minutes: -start.getTimezoneOffset(),
      ended_at: new Date(start.getTime() + 11 * 60 * 1000).toISOString(),
      status: done_reps === 20 ? 'finished' : 'stopped',
      daily_goal: 1,
      items: [
        { workout_id: null, name: 'Wrist curl', target_reps: 20, hold_seconds: 10, done_reps },
      ],
    });
  }
}
