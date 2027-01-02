/**
 * The phone's tables. Screens, coach and voice never import this file: they use ./index.ts.
 *
 * To change a table, add a version with an upgrade step below the last one. Never edit an old
 * version, because phones have it.
 */
import { Dexie, type EntityTable, type Table } from 'dexie';
import { useSyncExternalStore } from 'react';
import type { ListRow, Me, MeChange, SessionIn, Workout, WorkoutIn } from '../api/types';
import type { Run } from '../engine/types';
import type { DraftPhoto, PastSession, WorkoutDraft } from './types';

/** As the server sends it. `deleted_at` is there while Undo is still possible. */
export type StoredWorkout = Workout & { deleted_at?: string };

export type StoredRow = ListRow & { position: number };

/** My own picture. `photo_url` is the server's address for it, null until it was sent. */
export type StoredPhoto = {
  workout_id: string;
  stamp: string; // a new one for every new picture
  type: string;
  bytes: ArrayBuffer;
  photo_url: string | null;
};

/** `items` and `ended_at` only for sessions made on this phone. */
export type StoredSession = PastSession & { ended_at?: string };

/** What somebody has done with their list, by the IDs. `changed`: they have other numbers. */
export type Done = { added: string[]; changed: string[]; gone: string[]; moved: boolean };

/**
 * Something the server has to be told. A photo's bytes are read from `photos` when it is sent. A list goes
 * with what was `done`: everything else in it may be different on another phone by now, and stays so. Only
 * one from an older version of the app does not say it.
 */
export type Change =
  | { kind: 'workout'; id: string; body: WorkoutIn }
  | { kind: 'workout_gone'; id: string }
  | { kind: 'photo'; id: string }
  | { kind: 'photo_gone'; id: string }
  | { kind: 'list'; body: ListRow[]; done?: Done }
  | { kind: 'me'; body: MeChange }
  | { kind: 'session'; id: string; body: SessionIn };

export type OutboxRow = {
  seq: number;
  address: string; // changes to the same address replace each other while they wait
  sending: 0 | 1;
  tries: number;
  change: Change;
};

/**
 * A change the server refused. `name` is the workout's, for the message. When the user has `read`
 * it, the row stays: it keeps the server's answer from wiping what exists only on this phone.
 */
export type ProblemRow = {
  seq: number;
  change: Change;
  name: string;
  code: string;
  read?: true;
};

type HalfFilled = { draft: WorkoutDraft; photo: DraftPhoto };

export type Settings = {
  me: Me;
  guest: { id: string; secret: string };
  break_seconds: number; // the rest between two exercises
  run: Run; // the running session
  [form: `draft/${string}`]: HalfFilled; // what somebody has typed into this form, and not saved
  draft: HalfFilled & { of: string }; // from an older version of the app, which kept only the last one
  bootstrap_at: string; // when the server last sent everything
  phone_id: string; // a new one whenever the phone is emptied for somebody else
  deleting: true; // the server was asked to delete everything, and its answer is still missing
  signed_out: true; // the server wants a password first; what waits here stays
  entered: true; // chose on the first page to go on without an account
  guest_asked: true; // the server was asked to make the guest, and its answer is still missing
  wants_ai: boolean; // has read what happens with a question, and said whether an AI may answer
  chose_language: true; // tapped on it here, since the last person has left this phone
};
export type SettingRow = { [K in keyof Settings]: { key: K; value: Settings[K] } }[keyof Settings];

export const db = new Dexie('physiocoach') as Dexie & {
  workouts: EntityTable<StoredWorkout, 'id'>;
  list: EntityTable<StoredRow, 'workout_id'>;
  photos: EntityTable<StoredPhoto, 'workout_id'>;
  sessions: EntityTable<StoredSession, 'id'>;
  outbox: EntityTable<OutboxRow, 'seq'>;
  problems: EntityTable<ProblemRow, 'seq'>;
  settings: Table<SettingRow, keyof Settings>;
};

db.version(1).stores({
  workouts: 'id',
  list: 'workout_id, position',
  photos: 'workout_id, [workout_id+stamp]',
  sessions: 'id, started_at',
  clips: '[of+part], of',
  outbox: '++seq, address',
  problems: '++seq',
  settings: 'key',
});

// The voice comes with the app now, at one speed for everybody.
db.version(2)
  .stores({ clips: null })
  .upgrade(async (phone) => {
    const settings = phone.table('settings');
    await settings.bulkDelete(['voice', 'speed']);
    // A session that waits goes on. It has the same steps as before, only other words.
    const left = await settings.get('run');
    if (!left) return;
    const { first_session, ...run } = left.value;
    const value = { break_seconds: 60, ...run, nth: first_session ? 0 : 1 };
    await settings.put({ key: 'run', value });
  });

/** What the tables answered last, for `useAnswer`. */
export let answers = new Map<string, unknown>();
const forgetters: (() => void)[] = [];

/** For what else the app remembers of a person as long as it is open. */
export function onForget(run: () => void): void {
  forgetters.push(run);
}

/** A new place for somebody else. What was still being read for the person before ends in the old one. */
export function forgetAnswers(): void {
  answers = new Map();
  for (const forget of forgetters) forget();
}

let failed = false;
const listeners = new Set<() => void>();

function tell(now: boolean): void {
  if (now === failed) return;
  failed = now;
  for (const listener of listeners) listener();
}

let wasOpen = false;
let isLost = false;
let loadAgain = () => {};

/** Runs once: when only a page that is loaded again gets its tables back. */
export function onLost(run: () => void): void {
  loadAgain = run;
}

/**
 * A phone can cut an app that was asleep off from its tables. Dexie opens them again, but after a few
 * failures never more. And iPhones up to iOS 26 give them only to a page that is loaded again: they say
 * so. Where this page never had them, that would go on for ever.
 */
export async function openAgain(): Promise<void> {
  try {
    await db.open();
  } catch (problem) {
    if (isLost || !wasOpen || !/refresh the page/i.test(String(problem))) return;
    isLost = true;
    loadAgain();
  }
}

/** One change to the phone: all of it, or nothing. */
export async function write<T>(work: () => Promise<T>): Promise<T> {
  if (Dexie.currentTransaction) return work(); // a part of another change, which is tried again as a whole
  const change = () => db.transaction('rw', db.tables, work);
  try {
    const result = await change().catch(() => openAgain().then(change));
    wasOpen = true;
    tell(false);
    return result;
  } catch (problem) {
    tell(true);
    throw problem;
  }
}

/** True from a change that did not fit on the phone until the next one that does. */
export function useNotSaved(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => failed,
  );
}

export async function getSetting<K extends keyof Settings>(
  key: K,
): Promise<Settings[K] | undefined> {
  const read = () => db.settings.get(key);
  const row = await read().catch(() => openAgain().then(read));
  return row?.value as Settings[K] | undefined;
}

export async function putSetting<K extends keyof Settings>(
  key: K,
  value: Settings[K],
): Promise<void> {
  await db.settings.put({ key, value } as SettingRow);
}
