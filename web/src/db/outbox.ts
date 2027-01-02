import { Dexie } from 'dexie';
import type { ListRow } from '../api/types';
import { type Change, db } from './schema';

let wake = () => {};

/** Runs whenever a person changed something. What the sender itself writes does not count. */
export function onNewChange(run: () => void): void {
  wake = run;
}

/** Puts a change in line for the server. Call it inside the same `write` as the change itself. */
export async function queue(change: Change): Promise<void> {
  await lineUp(change);
  Dexie.ignoreTransaction(wake);
}

export function addressOf(change: Change): string {
  if (change.kind === 'list' || change.kind === 'me') return change.kind;
  return `${change.kind.replace('_gone', '')}/${change.id}`;
}

/** To see whether two lists are the same. An old one does not say "both sides". */
export const inWords = (rows: ListRow[]): string =>
  rows
    .map((row) => [row.workout_id, row.reps, row.hold_seconds, row.rest_seconds, !!row.both_sides])
    .join();

const both = (one: string[], other: string[]) => [...new Set([...one, ...other])];

/** A newer change to the same address, with all that the one before it still had to say. */
export function joined(before: Change | undefined, now: Change): Change {
  if (before?.kind === 'me' && now.kind === 'me') {
    return { kind: 'me', body: { ...before.body, ...now.body } };
  }
  if (before?.kind !== 'list' || now.kind !== 'list') return now;
  const [old, done] = [before.done, now.done];
  if (!old || !done) return { kind: 'list', body: now.body };
  const added = both(old.added, done.added);
  const [changed, gone] = [both(old.changed, done.changed), both(old.gone, done.gone)];
  return { ...now, done: { added, changed, gone, moved: old.moved || done.moved } };
}

/**
 * A newer change to the same address takes the place of the waiting one, but never of one that is
 * being sent. The list always goes to the back, behind every workout it names.
 */
export async function lineUp(change: Change): Promise<void> {
  const address = addressOf(change);
  const isList = change.kind === 'list';
  const refused = db.problems.filter((row) => addressOf(row.change) === address);
  const before = isList ? (await refused.clone().first())?.change : undefined;
  await refused.delete(); // a new try
  const waiting = await db.outbox
    .where('address')
    .equals(address)
    .filter((row) => !row.sending)
    .first();
  const all = joined(waiting?.change ?? before, change);
  const row = { address, sending: 0 as const, tries: 0, change: all };
  if (waiting && !isList) return void (await db.outbox.put({ ...row, seq: waiting.seq }));
  if (waiting) await db.outbox.delete(waiting.seq);
  await db.outbox.add(row);
}

/** Forgets what still waits for this workout: it is about to be deleted. */
export async function forgetPhotoChanges(id: string): Promise<void> {
  await db.outbox
    .where('address')
    .equals(`photo/${id}`)
    .filter((row) => !row.sending)
    .delete();
}
