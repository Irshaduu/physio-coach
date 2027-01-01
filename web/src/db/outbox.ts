import { Dexie } from 'dexie';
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

/**
 * A newer change to the same address takes the place of the waiting one, but never of one that is
 * being sent. The list always goes to the back, behind every workout it names.
 */
export async function lineUp(change: Change): Promise<void> {
  const address = addressOf(change);
  await db.problems.filter((row) => addressOf(row.change) === address).delete(); // a new try
  const waiting = await db.outbox
    .where('address')
    .equals(address)
    .filter((row) => !row.sending)
    .first();
  const row = { address, sending: 0 as const, tries: 0, change };

  if (waiting && change.kind === 'list') await db.outbox.delete(waiting.seq);
  else if (waiting) {
    if (change.kind === 'me' && waiting.change.kind === 'me') {
      row.change = { kind: 'me', body: { ...waiting.change.body, ...change.body } };
    }
    await db.outbox.put({ ...row, seq: waiting.seq });
    return;
  }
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
