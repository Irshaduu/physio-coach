import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { newId } from '../id';
import {
  deleteWorkout,
  endRun,
  loadRun,
  moveWorkout,
  openPhone,
  readPhoneId,
  STARTING_NUMBERS,
  saveMe,
  saveRun,
  saveSession,
  saveWorkout,
  undoDelete,
  useUndo,
  type WorkoutDraft,
} from '.';
import { photoAddresses } from './photos';
import { readList } from './read';
import { db, getSetting } from './schema';
import { clearPhone } from './store';
import { finishDeletes } from './workouts';

const draft = (name = 'Wrist curl', id = newId()): WorkoutDraft => ({
  id,
  name,
  description: 'Slowly up, slowly down.',
  ...STARTING_NUMBERS,
});
const photo = (text: string) => new Blob([text], { type: 'image/webp' });
const names = async () => (await readList()).map((entry) => entry.workout.name);
const waiting = async () => (await db.outbox.toArray()).map((row) => row.address.split('/')[0]);

/** What a phone does when the app is closed and opened again. */
async function reopen() {
  db.close();
  await db.open();
  await openPhone();
}

describe('a new person', () => {
  it('becomes a guest without being asked, once', async () => {
    await openPhone();
    const guest = await getSetting('guest');
    await reopen();
    expect(await getSetting('guest')).toEqual(guest);
    expect(guest?.secret).toHaveLength(64);
    expect(await getSetting('me')).toMatchObject({ is_guest: true, daily_goal: 1, language: 'en' });
  });

  it.each([
    ['ml', ['ml-IN', 'en-IN']],
    ['ml', ['ta-IN', 'ml', 'en']], // the first one that the app has
    ['en', ['en-IN', 'ml-IN']],
    ['en', ['de-AT']],
  ])('starts in %s when the phone speaks %j', async (language, languages) => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);
    await openPhone();
    expect((await getSetting('me'))?.language).toBe(language);
  });
});

describe('making and changing a workout', () => {
  it('is still there after closing the app, with its photo', async () => {
    await openPhone();
    await saveWorkout(draft(), photo('first'));
    await reopen();
    const [entry] = await readList();
    expect(entry).toMatchObject({ workout: { name: 'Wrist curl', mine: true }, reps: 10 });
    expect(entry?.photo).toMatch(/^blob:/);
    expect(new TextDecoder().decode((await db.photos.toArray())[0]?.bytes)).toBe('first');
  });

  it('has one address for its photo when two parts of the screen ask at the same moment', async () => {
    const taken = vi.spyOn(URL, 'revokeObjectURL');
    await saveWorkout(draft(), photo('first'));
    const [first, second] = await Promise.all([photoAddresses(), photoAddresses()]);
    expect([...first.values()]).toMatchObject([expect.stringMatching(/^blob:/)]);
    expect(second).toEqual(first);
    expect(taken).not.toHaveBeenCalled(); // or the picture on the screen would be broken
  });

  it('puts the workout, its photo and then the list in line for the server', async () => {
    await openPhone();
    await saveWorkout(draft('One'), photo('x'));
    await saveWorkout(draft('Two'));
    expect(await waiting()).toEqual(['workout', 'photo', 'workout', 'list']);
    const rows = await db.outbox.toArray();
    expect(rows.at(-1)?.change).toMatchObject({ kind: 'list', body: [{ reps: 10 }, { reps: 10 }] });
  });

  it('makes one workout of a double tap', async () => {
    const same = draft();
    await Promise.all([saveWorkout(same), saveWorkout(same)]);
    expect(await names()).toEqual(['Wrist curl']);
    expect(await waiting()).toEqual(['workout', 'list']);
  });

  it('keeps, changes or removes the photo', async () => {
    const same = draft();
    await saveWorkout(same, photo('first'));
    const first = (await readList())[0]?.photo;
    await saveWorkout({ ...same, name: 'New name' });
    expect((await readList())[0]).toMatchObject({ workout: { name: 'New name' }, photo: first });
    await saveWorkout(same, photo('second'));
    expect((await readList())[0]?.photo).not.toBe(first);
    await saveWorkout(same, null);
    expect((await readList())[0]?.photo).toBeNull();
    expect(await waiting()).toEqual(['workout', 'photo', 'list']);
  });

  it('never replaces a change that is being sent', async () => {
    const same = draft();
    await saveWorkout(same);
    await db.outbox.toCollection().modify({ sending: 1 });
    await saveWorkout({ ...same, name: 'Newer', reps: 7 });
    expect(await waiting()).toEqual(['workout', 'list', 'workout', 'list']);
  });

  it('puts only what is new in line: another phone may have changed the rest', async () => {
    const same = draft();
    await saveWorkout(same);
    await db.outbox.clear();
    await saveWorkout(same); // "Save", without changing anything
    expect(await waiting()).toEqual([]);
    await saveWorkout({ ...same, name: 'Newer' });
    expect(await waiting()).toEqual(['workout']);
    await db.outbox.clear();
    await saveWorkout({ ...same, name: 'Newer', reps: 7 });
    expect(await waiting()).toEqual(['list']);
  });

  it('never cuts an emoji in two', async () => {
    await openPhone();
    await saveWorkout(draft(`${'x'.repeat(79)}💪`));
    await saveMe({ name: ` ${'x'.repeat(59)}💪` });
    expect(await names()).toEqual(['x'.repeat(79)]);
    expect((await getSetting('me'))?.name).toBe('x'.repeat(59));
  });

  it('needs a name and keeps numbers in range', async () => {
    await expect(saveWorkout(draft('  '))).rejects.toThrow();
    await saveWorkout({ ...draft(' Curl '), reps: 500, hold_seconds: 0, rest_seconds: -3 });
    expect((await readList())[0]).toMatchObject({
      workout: { name: 'Curl' },
      reps: 50,
      hold_seconds: 1,
      rest_seconds: 0,
    });
  });
});

describe('order and deleting', () => {
  it('moves a workout up and down, and past the ends nothing happens', async () => {
    for (const name of ['A', 'B', 'C']) await saveWorkout(draft(name, `id-${name}`));
    await moveWorkout('id-C', -1);
    expect(await names()).toEqual(['A', 'C', 'B']);
    await moveWorkout('id-A', -1);
    await moveWorkout('id-B', 1);
    expect(await names()).toEqual(['A', 'C', 'B']);
  });

  it('jumps over a workout that waits for Undo', async () => {
    for (const name of ['A', 'B', 'C']) await saveWorkout(draft(name, `id-${name}`));
    await deleteWorkout('id-B');
    await moveWorkout('id-C', -1);
    expect(await names()).toEqual(['C', 'A']);
    await undoDelete('id-B');
    expect(await names()).toHaveLength(3);
  });

  it('brings a workout back in its old place', async () => {
    for (const name of ['A', 'B']) await saveWorkout(draft(name, `id-${name}`));
    await deleteWorkout('id-A');
    expect(await names()).toEqual(['B']);
    await undoDelete('id-A');
    await finishDeletes();
    expect(await names()).toEqual(['A', 'B']);
  });

  it('offers Undo only for the last of two', async () => {
    for (const name of ['A', 'B', 'C']) await saveWorkout(draft(name, `id-${name}`));
    await deleteWorkout('id-A');
    await deleteWorkout('id-B');
    const { result } = renderHook(() => useUndo());
    await waitFor(() => expect(result.current?.name).toBe('B'));
    expect(await db.workouts.get('id-A')).toBeUndefined();
    await undoDelete('id-B');
    expect(await names()).toEqual(['B', 'C']);
  });

  it('hides only one at a time, also when two are taken out in the same moment', async () => {
    const [first, second] = [draft('First'), draft('Second')];
    await saveWorkout(first);
    await saveWorkout(second);
    await Promise.all([deleteWorkout(first.id), deleteWorkout(second.id)]);
    expect((await db.workouts.toArray()).map(({ name }) => name)).toEqual(['Second']);
    await undoDelete(second.id);
    expect(await names()).toEqual(['Second']);
  });

  it('tells the server only when Undo is over', async () => {
    const same = draft();
    await saveWorkout(same, photo('x'));
    await db.outbox.clear();
    await deleteWorkout(same.id);
    expect(await waiting()).toEqual([]);
    await reopen(); // the app was closed before the six seconds were over
    expect(await waiting()).toEqual(['workout']);
    expect((await db.outbox.toArray())[0]?.change.kind).toBe('workout_gone');
    expect(await db.photos.count()).toBe(0);
  });

  it('keeps nobody out of a full phone that could not do it when the app was opened', async () => {
    await openPhone();
    await saveWorkout(draft('Kept'));
    const gone = draft('Gone');
    await saveWorkout(gone);
    await deleteWorkout(gone.id);
    for (const change of ['put', 'add'] as const) {
      vi.spyOn(IDBObjectStore.prototype, change).mockImplementation(() => {
        throw new DOMException('no room', 'QuotaExceededError');
      });
    }
    await reopen();
    expect(await names()).toEqual(['Kept']);
  });

  it('really deletes after six seconds', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const same = draft();
    await saveWorkout(same);
    await deleteWorkout(same.id);
    vi.advanceTimersByTime(6000);
    vi.useRealTimers();
    await vi.waitFor(async () => expect(await db.workouts.count()).toBe(0));
  });

  it('gives a second Undo its full six seconds', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const same = draft();
    await saveWorkout(same);
    await deleteWorkout(same.id);
    vi.advanceTimersByTime(5000);
    await undoDelete(same.id);
    await deleteWorkout(same.id);
    vi.advanceTimersByTime(5000);
    vi.useRealTimers();
    await new Promise((done) => setTimeout(done, 30));
    await undoDelete(same.id);
    expect(await names()).toEqual(['Wrist curl']);
  });

  it('sends nothing of a photo that was deleted before it was sent', async () => {
    const same = draft();
    await saveWorkout(same, photo('x'));
    await deleteWorkout(same.id);
    await finishDeletes();
    expect((await db.outbox.toArray()).map((row) => row.change.kind)).toEqual([
      'workout_gone',
      'list',
    ]);
  });
});

describe('name, choices, sessions', () => {
  it('joins changes to me into one', async () => {
    await openPhone();
    await saveMe({ name: 'Asha' });
    await saveMe({ language: 'ml' });
    expect(await getSetting('me')).toMatchObject({ name: 'Asha', language: 'ml' });
    expect((await db.outbox.toArray()).map((row) => row.change)).toEqual([
      { kind: 'me', body: { name: 'Asha', language: 'ml' } },
    ]);
  });

  it('keeps a session once, with its totals', async () => {
    const id = newId();
    const item = {
      workout_id: null,
      name: 'Curl',
      target_reps: 20,
      hold_seconds: 10,
      done_reps: 7,
    };
    const session = {
      started_at: '2026-12-26T07:30:00.000Z',
      ended_at: '2026-12-26T07:40:00.000Z',
      utc_offset_minutes: 330,
      status: 'stopped' as const,
      daily_goal: 1 as const,
      items: [item, { ...item, done_reps: 20 }],
    };
    await saveSession(id, session);
    await saveSession(id, { ...session, items: [item] });
    expect(await db.sessions.toArray()).toMatchObject([{ id, done: 27, target: 40 }]);
    expect(await waiting()).toEqual(['session']);
  });

  it('remembers the running session', async () => {
    const run = {
      phone_id: await readPhoneId(),
      session_id: newId(),
      started_at: '2026-12-26T07:30:00.000Z',
      utc_offset_minutes: 330,
      nth: 3,
      break_seconds: 30,
      items: [],
      index: 12,
      done: [7],
      last_active_at: '2026-12-26T07:35:00.000Z',
    };
    await saveRun(run);
    await reopen();
    expect(await loadRun()).toEqual(run);
    await endRun(run, null);
    expect(await loadRun()).toBeNull();
  });

  it('keeps nothing of a session whose person has left the phone', async () => {
    const at = '2026-12-26T07:30:00.000Z';
    const run = {
      ...{ phone_id: await readPhoneId(), session_id: newId(), started_at: at, last_active_at: at },
      ...{ utc_offset_minutes: 330, nth: 3, break_seconds: 30, items: [], index: 1, done: [7] },
    };
    await clearPhone();
    expect(await saveRun(run)).toBe(false);
    expect(await loadRun()).toBeNull();
  });
});
