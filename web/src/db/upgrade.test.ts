/** A phone that an older version of the app has used. */
import Dexie from 'dexie';
import { expect, it } from 'vitest';
import { stepsOf } from '../coach/steps';
import { loadRun, readSettings } from '.';
import { db } from './schema';

const RUN = {
  ...{ phone_id: 'p', session_id: 's', utc_offset_minutes: 330, index: 9, done: [1] },
  ...{ started_at: '2026-12-27T08:00:00Z', last_active_at: '2026-12-27T08:10:00Z' },
  items: [
    {
      ...{ workout_id: 'x', name: 'Wrist curl', description: '', body_part: null },
      ...{ reps: 4, hold_seconds: 3, rest_seconds: 2 },
    },
  ],
};

it.each([
  ['the first session', { first_session: true }, { nth: 0, break_seconds: 60 }],
  ['a later one', { first_session: false, break_seconds: 15 }, { nth: 1, break_seconds: 15 }],
])('a session that waits keeps its place: %s', async (_, before, now) => {
  await db.delete();
  const old = new Dexie('physiocoach');
  old.version(1).stores({
    ...{ workouts: 'id', list: 'workout_id, position', photos: 'workout_id, [workout_id+stamp]' },
    ...{ sessions: 'id, started_at', clips: '[of+part], of', outbox: '++seq, address' },
    ...{ problems: '++seq', settings: 'key' },
  });
  await old.table('settings').bulkPut([
    ...[
      { key: 'voice', value: 'Heera' },
      { key: 'speed', value: 0.8 },
    ], // nobody asks for them now
    ...[
      { key: 'break_seconds', value: 15 },
      { key: 'run', value: { ...RUN, ...before } },
    ],
  ]);
  old.close();

  await db.open();
  const run = await loadRun();
  expect(run).toEqual({ ...RUN, ...now });
  expect(stepsOf(run as NonNullable<typeof run>)[9]).toBeDefined();
  expect(await readSettings()).toEqual({ break_seconds: 15 });
  expect(await db.settings.count()).toBe(2);
});
