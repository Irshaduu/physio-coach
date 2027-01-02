/** Sends the outbox: one change at a time, in order. Runs only inside `locked`. */
import type { ListChange, ListRow, Workout } from '../api/types';
import { joined } from './outbox';
import { type Answer, ask, isSignedOut, type Refusal } from './request';
import { type Change, db, type OutboxRow, write } from './schema';

const REFUSED = [400, 404, 409, 413, 422];
const TRIES = 5;

/** `later`: try again. `signed_out`: the server does not know this phone at the moment. */
export type Sent = 'sent' | 'later' | 'no_internet' | 'signed_out';

export async function sendWaiting(): Promise<Sent> {
  await putBackAll();
  for (;;) {
    const row = await takeNext();
    if (!row) return 'sent';
    const answer = await tell(row.change);
    if (answer.ok) {
      await done(row);
      // Somebody has changed it on another phone: now this one asks for everything.
      if (isNews(row.change, answer.data)) await db.settings.delete('bootstrap_at');
      continue;
    }
    if (isSignedOut(answer)) {
      await putBack(row);
      return 'signed_out';
    }
    const tries = row.tries + ((await isItsFault(answer)) ? 1 : 0);
    if (REFUSED.includes(answer.status) || tries === TRIES) {
      await refuse(row, answer.code);
      continue; // one bad change never blocks the rest
    }
    await putBack({ ...row, tries });
    return answer.code === 'no_internet' ? 'no_internet' : 'later';
  }
}

/** The app was closed while it was sending: nobody knows whether that arrived, so it goes again. */
async function putBackAll(): Promise<void> {
  for (const row of await db.outbox.filter((each) => !!each.sending).toArray()) await putBack(row);
}

async function takeNext(): Promise<OutboxRow | undefined> {
  return write(async () => {
    const row = await db.outbox.orderBy('seq').first();
    if (row) await db.outbox.update(row.seq, { sending: 1 });
    return row;
  });
}

/** Unless something newer took its place meanwhile: without https two tabs may send at once. */
async function done({ seq }: OutboxRow): Promise<void> {
  await write(async () => {
    if ((await db.outbox.get(seq))?.sending) await db.outbox.delete(seq);
  });
}

const inWords = (rows: ListRow[]) =>
  rows
    .map((each) => [
      each.workout_id,
      each.reps,
      each.hold_seconds,
      each.rest_seconds,
      !!each.both_sides,
    ])
    .join();

/** The server has another list now than the one that was sent. */
const isNews = (change: Change, answer: unknown) =>
  change.kind === 'list' && inWords(change.body) !== inWords(answer as ListRow[]);

/** Back in line, unless a newer change to the same address came in meanwhile. */
async function putBack(row: OutboxRow): Promise<void> {
  await write(async () => {
    const newer = await newerThan(row);
    if (!newer) {
      await db.outbox.update(row.seq, { sending: 0, tries: row.tries });
      return;
    }
    const change = joined(row.change, newer.change);
    // It keeps the place of the old one: the photo of a new exercise waits behind it. Only the list
    // stays at the back.
    const [stays, goes] = change.kind === 'list' ? [newer, row] : [row, newer];
    await db.outbox.delete(goes.seq);
    await db.outbox.put({ ...newer, seq: stays.seq, change });
  });
}

/**
 * The server failed over this one change, although it and its database work at this very moment.
 * Without that second question, a day without the database would look like many refused changes.
 */
async function isItsFault(answer: Refusal): Promise<boolean> {
  return answer.status >= 500 && (await ask('GET', '/bootstrap')).ok;
}

function newerThan(row: OutboxRow): Promise<OutboxRow | undefined> {
  return db.outbox
    .where('address')
    .equals(row.address)
    .filter((each) => each.seq > row.seq)
    .first();
}

async function refuse(row: OutboxRow, code: string): Promise<void> {
  const { seq, change } = row;
  await write(async () => {
    const newer = await newerThan(row);
    if (newer) {
      await db.outbox.delete(seq); // the user has changed it already
      if (change.kind === 'list') {
        await db.outbox.update(newer.seq, { change: joined(change, newer.change) });
      }
      return;
    }
    const name = 'id' in change ? ((await db.workouts.get(change.id))?.name ?? '') : '';
    await db.outbox.delete(seq);
    await db.problems.add({ change, name, code });
  });
}

async function tell(change: Change): Promise<Answer<unknown>> {
  switch (change.kind) {
    case 'workout':
      return ask<Workout>('PUT', `/workouts/${change.id}`, change.body);
    case 'workout_gone':
      return ask('DELETE', `/workouts/${change.id}`);
    case 'photo':
      return tellPhoto(change.id);
    case 'photo_gone':
      return ask('DELETE', `/workouts/${change.id}/photo`);
    case 'list': {
      const { body, changed, gone } = change;
      if (!changed || !gone) return ask<ListRow[]>('PUT', '/list', body);
      return ask<ListRow[]>('PATCH', '/list', { rows: body, changed, gone } satisfies ListChange);
    }
    case 'me':
      return ask('PATCH', '/me', change.body);
    case 'session':
      return ask('PUT', `/sessions/${change.id}`, change.body);
  }
}

async function tellPhoto(id: string): Promise<Answer<unknown>> {
  const photo = await db.photos.get(id);
  if (!photo) return { ok: true, data: null }; // removed before it was sent
  const form = new FormData();
  form.append('file', new Blob([photo.bytes], { type: photo.type }), 'photo');
  const answer = await ask<Workout>('POST', `/workouts/${id}/photo`, form);
  if (answer.ok) {
    const { photo_url } = answer.data;
    await write(async () => {
      if ((await db.photos.get(id))?.stamp !== photo.stamp) return; // a newer one waits already
      await db.photos.update(id, { photo_url });
      await db.workouts.update(id, { photo_url });
    });
  }
  return answer;
}
