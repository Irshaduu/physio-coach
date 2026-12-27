/** Ready-made exercises in my plan. */
import { expect, it } from 'vitest';
import type { Workout } from '../api/types';
import { addReady, deleteWorkout, READY, STARTING_NUMBERS, saveWorkout } from '.';
import { readList } from './read';
import { db } from './schema';
import { finishDeletes } from './workouts';

const [chin, turn] = READY as [Workout, Workout, ...Workout[]];
const names = async () => (await readList()).map((entry) => entry.workout.name);
const waiting = async () => (await db.outbox.toArray()).map((row) => row.address);
const seven = { ...STARTING_NUMBERS, reps: 7 };

it('come with their own numbers, and once', async () => {
  await addReady([chin.id, turn.id]);
  await addReady([chin.id]);
  expect(await names()).toEqual([chin.name, turn.name]);
  const [first, second] = await readList();
  expect(first).toMatchObject({ ...chin.suggested, both_sides: false });
  expect(second).toMatchObject({ ...turn.suggested, both_sides: true });
  expect(first?.photo).toBe('/library/chin-tuck.svg');
  expect(await waiting()).toEqual(['list']);
});

it('have the texts and the picture of this app, also when the phone keeps older ones', async () => {
  await addReady([chin.id]);
  await db.workouts.update(chin.id, { name: 'Old name', photo_url: '/library/old.webp' });
  expect(await readList()).toMatchObject([
    { workout: { name: chin.name, name_ml: chin.name_ml }, photo: '/library/chin-tuck.svg' },
  ]);
});

it('come with the numbers that somebody chose', async () => {
  await addReady([chin.id], new Map([[chin.id, seven]]));
  expect(await readList()).toMatchObject([{ workout: { name: chin.name }, ...seven }]);
});

it('change only in their numbers', async () => {
  await addReady([chin.id]);
  await saveWorkout({
    id: chin.id,
    name: 'Mine now',
    description: '',
    body_part: 'knee',
    ...seven,
  });
  expect(await readList()).toMatchObject([
    { workout: { name: chin.name, description: chin.description, body_part: 'neck' }, reps: 7 },
  ]);
  expect(await waiting()).toEqual(['list']);
});

it('can be added again after they were deleted', async () => {
  await addReady([chin.id]);
  await deleteWorkout(chin.id);
  await finishDeletes();
  expect(await names()).toEqual([]);
  expect(await waiting()).toEqual(['list']);
  await addReady([chin.id]);
  expect(await names()).toEqual([chin.name]);
});

it('come back as they were when they were taken off a moment ago', async () => {
  await addReady([chin.id, turn.id], new Map([chin, turn].map(({ id }) => [id, seven])));
  await deleteWorkout(chin.id);
  await addReady([chin.id]);
  await finishDeletes(); // the six seconds are over
  expect(await names()).toEqual([chin.name, turn.name]);
  expect((await readList())[0]).toMatchObject(seven);
});

it('come back with other numbers when somebody chose them in that moment', async () => {
  await addReady([chin.id, turn.id]);
  await deleteWorkout(chin.id);
  await addReady([chin.id], new Map([[chin.id, seven]]));
  await finishDeletes();
  expect(await names()).toEqual([chin.name, turn.name]);
  expect((await readList())[0]).toMatchObject(seven);
});
