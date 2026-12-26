/** Puts the server's answer onto the phone, without losing anything the server does not have. */
import type { Bootstrap, Me } from '../api/types';
import { newId } from '../id';
import { db, getSetting, putSetting, type StoredRow, write } from './schema';

/**
 * `stored`: the phone now shows what the server has. `waiting`: something still has to be sent
 * first. `other`: the server answered as somebody else than the one whose data is on this phone.
 */
export async function store(data: Bootstrap): Promise<'stored' | 'waiting' | 'other'> {
  return write(async () => {
    const me = await getSetting('me');
    if (me && !me.is_guest && me.id !== data.me.id) return 'other';
    if (me && me.is_demo !== data.me.is_demo) return 'other'; // a demo is thrown away
    if (await db.outbox.count()) {
      await becomeMe(data.me);
      return 'waiting';
    }

    const problems = (await db.problems.toArray()).map((row) => row.change);
    const refused = new Set(problems.flatMap((change) => ('id' in change ? [change.id] : [])));
    const myChoices = problems.find((change) => change.kind === 'me')?.body;
    await becomeMe({ ...data.me, ...withoutNulls(myChoices) });

    const old = await db.workouts.toArray();
    const keep = new Set(old.filter((each) => each.deleted_at || refused.has(each.id)).map(idOf));
    const theirs = data.workouts.filter((workout) => !keep.has(workout.id));
    const known = new Set([...keep, ...data.workouts.map(idOf)]);
    const gone = old.map(idOf).filter((id) => !known.has(id));
    await db.workouts.bulkDelete(gone);
    await db.photos.bulkDelete(gone);
    await db.clips.where('of').anyOf(gone).delete();
    await db.workouts.bulkPut(theirs);
    const withoutPhoto = theirs.filter((workout) => !workout.photo_url).map(idOf);
    await db.photos.bulkDelete(withoutPhoto);

    if (!problems.some((change) => change.kind === 'list')) {
      const mine = await db.list.orderBy('position').toArray();
      const inList = new Set(data.list.map((row) => row.workout_id));
      const extra = mine.filter((row) => keep.has(row.workout_id) && !inList.has(row.workout_id));
      const rows: StoredRow[] = [...data.list, ...extra].map((row, position) => ({
        ...row,
        position,
      }));
      await db.list.clear();
      await db.list.bulkAdd(rows);
    }

    // A session never changes and is never deleted, so only new ones are added.
    const have = new Set(await db.sessions.toCollection().primaryKeys());
    await db.sessions.bulkAdd(data.sessions.filter((session) => !have.has(session.id)));
    await putSetting('bootstrap_at', new Date().toISOString());
    await db.settings.delete('deleting'); // it was not deleted: here it is
    return 'stored';
  });
}

/** The person on this phone, as the server knows them, with the changes that still wait here. */
export async function becomeMe(me: Me): Promise<void> {
  await write(async () => {
    await putSetting('me', { ...me, ...(await waitingChangesOfMe()) });
    await db.settings.delete('signed_out');
  });
}

/** Forgets the person. The voice and its speed stay: they belong to the phone. */
export async function clearPhone(): Promise<void> {
  await write(async () => {
    const voice = await getSetting('voice');
    const speed = await getSetting('speed');
    await Promise.all(db.tables.map((table) => table.clear()));
    await putSetting('phone_id', newId());
    if (voice !== undefined) await putSetting('voice', voice);
    if (speed !== undefined) await putSetting('speed', speed);
  });
  forgetDrafts(); // a half-typed workout is private, too
}

async function waitingChangesOfMe(): Promise<Partial<Me>> {
  const changes: Partial<Me> = {};
  for (const { change } of await db.outbox.orderBy('seq').toArray()) {
    if (change.kind === 'me') Object.assign(changes, withoutNulls(change.body));
  }
  return changes;
}

function withoutNulls(change: object | undefined): Partial<Me> {
  return Object.fromEntries(
    Object.entries(change ?? {}).filter(([, value]) => value !== null && value !== undefined),
  );
}

function idOf({ id }: { id: string }): string {
  return id;
}

function forgetDrafts(): void {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith('form:')) sessionStorage.removeItem(key);
    }
  } catch {
    // A closed storage has kept nothing.
  }
}
