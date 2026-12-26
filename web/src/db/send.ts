/** Sends the outbox: one change at a time, in order. Runs only inside `locked`. */
import type { ListRow, Workout } from '../api/types';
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
      continue;
    }
    if (isSignedOut(answer)) {
      await putBack(row);
      return 'signed_out';
    }
    if (REFUSED.includes(answer.status) || (await isHopeless(row, answer))) {
      await refuse(row, answer.code);
      continue; // one bad change never blocks the rest
    }
    await putBack({ ...row, tries: row.tries + (answer.status >= 500 ? 1 : 0) });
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

/** Back in line, unless a newer change to the same address came in meanwhile. */
async function putBack(row: OutboxRow): Promise<void> {
  await write(async () => {
    const newer = await newerThan(row);
    if (!newer) {
      await db.outbox.update(row.seq, { sending: 0, tries: row.tries });
      return;
    }
    if (row.change.kind === 'me' && newer.change.kind === 'me') {
      const body = { ...row.change.body, ...newer.change.body };
      await db.outbox.update(newer.seq, { change: { kind: 'me', body } });
    }
    await db.outbox.delete(row.seq);
  });
}

/**
 * The server fails every time over this one change, although it and its database work. Without
 * that second question, a day without the database would look like many refused changes.
 */
async function isHopeless(row: OutboxRow, answer: Refusal): Promise<boolean> {
  if (answer.status < 500 || row.tries + 1 < TRIES) return false;
  return (await ask('GET', '/bootstrap')).ok;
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
    if (await newerThan(row)) {
      await db.outbox.delete(seq); // the user has changed it already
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
    case 'list':
      return ask<ListRow[]>('PUT', '/list', change.body);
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
