/** What somebody can choose for an exercise and for the coach. */
import { expect, it } from 'vitest';
import { newId } from '../id';
import {
  forgetDraft,
  keepDraft,
  openPhone,
  readDraft,
  STARTING_NUMBERS,
  saveSettings,
  saveWorkout,
  type WorkoutDraft,
} from '.';
import { readList, readSettings } from './read';
import { db, putSetting } from './schema';

const draft = (): WorkoutDraft => ({
  ...{ id: newId(), name: 'Wrist curl', description: '' },
  ...STARTING_NUMBERS,
});
const row = async () => (await readList())[0];

/** What a phone does when the app is closed and opened again. */
async function openAgain() {
  db.close();
  await db.open();
  await openPhone();
}

it('both sides and the part of the body are kept, changed and taken back', async () => {
  const same = draft();
  await saveWorkout({ ...same, both_sides: true, body_part: 'hand' });
  await openAgain();
  expect(await row()).toMatchObject({ both_sides: true, workout: { body_part: 'hand' } });
  await saveWorkout({ ...same, both_sides: true, body_part: 'elbow' });
  expect(await row()).toMatchObject({ both_sides: true, workout: { body_part: 'elbow' } });
  await saveWorkout(same);
  expect(await row()).toMatchObject({ both_sides: false, workout: { body_part: null } });
});

it('the server hears of both', async () => {
  await saveWorkout({ ...draft(), both_sides: true, body_part: 'hand' });
  expect((await db.outbox.toArray()).map(({ change }) => change)).toMatchObject([
    { kind: 'workout', body: { body_part: 'hand' } },
    { kind: 'list', body: [{ both_sides: true }] },
  ]);
});

it('a list of the first version is for one side', async () => {
  await saveWorkout(draft());
  await db.list.toCollection().modify((each) => {
    Reflect.deleteProperty(each, 'both_sides');
  });
  expect(await row()).toMatchObject({ both_sides: false });
});

it('the rest between two exercises belongs to the phone', async () => {
  await openPhone();
  expect(await readSettings()).toEqual({ break_seconds: 30 });
  await saveSettings({ break_seconds: 15 });
  await openAgain();
  expect(await readSettings()).toMatchObject({ break_seconds: 15 });
  expect(await db.outbox.count()).toBe(0); // the server never hears of it
});

it('every form that was left half-filled is kept, and not only the last one', async () => {
  const photo = { type: 'image/webp', bytes: new ArrayBuffer(3) };
  const [mine, other] = [draft(), { ...draft(), name: 'Neck turn' }];
  await keepDraft('new', mine, photo);
  await keepDraft(other.id, other, undefined);
  expect(await readDraft('new')).toEqual({ draft: mine, photo });
  expect(await readDraft(other.id)).toMatchObject({ draft: { name: 'Neck turn' } });
  await forgetDraft(other.id);
  expect(await readDraft(other.id)).toBeNull();
  expect(await readDraft('new')).toMatchObject({ draft: mine });
});

it('the one that an older version of the app has kept is still there', async () => {
  const mine = draft();
  await putSetting('draft', { of: 'new', draft: mine, photo: null });
  expect(await readDraft(mine.id)).toBeNull();
  expect(await readDraft('new')).toMatchObject({ draft: mine });
  await forgetDraft('new');
  expect(await readDraft('new')).toBeNull();
});
