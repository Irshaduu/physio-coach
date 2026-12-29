import { useLiveQuery } from 'dexie-react-hooks';
import type { Me, SessionTotal, Workout } from '../api/types';
import { nameOf, phoneLanguage, texts } from '../text/texts';
import { READY, staticAddress } from './library';
import { photoAddresses } from './photos';
import { answers, db, getSetting, type ProblemRow } from './schema';
import type { ListEntry } from './types';

// Screens update by themselves when a table changes. undefined always means: still reading.

/**
 * A screen that opens again shows at once what the tables answered last, and is not empty for a
 * moment: Pause leads from one screen to the other, and nothing may flicker.
 */
function useAnswer<T>(name: string, read: () => Promise<T>): T | undefined {
  const ask = async () => {
    const answer = await read();
    answers.set(name, answer);
    return answer;
  };
  return useLiveQuery(ask, [], answers.get(name) as T | undefined);
}

/** My list, in order. */
export function useList(): ListEntry[] | undefined {
  return useAnswer('list', readList);
}

/** One workout of my list. null: it is not in my list. */
export function useWorkout(id: string): ListEntry | null | undefined {
  return useLiveQuery(
    async () => (await readList()).find((entry) => entry.workout.id === id) ?? null,
    [id],
  );
}

/** Every session, oldest first. */
export function useSessions(): SessionTotal[] | undefined {
  return useAnswer('sessions', () => db.sessions.orderBy('started_at').toArray());
}

/** Whether there was a session on this phone before. undefined: still reading. */
export function useHasSessions(): boolean | undefined {
  return useAnswer('has-sessions', async () => (await countSessions()) > 0);
}

/** Whether any session was ever finished. */
export function useFinishedOnce(): boolean {
  return !!useLiveQuery(() => db.sessions.filter((each) => each.status === 'finished').first());
}

export function useMe(): Me | undefined {
  return useAnswer('me', readMe);
}

/** Nobody has chosen on this phone how to go on: the first page asks. undefined: still reading. */
export function useIsNew(): boolean | undefined {
  return useAnswer('new', async () => {
    if ((await readMe())?.is_guest === false || (await getSetting('entered'))) return false;
    return !(await db.list.count()) && !(await countSessions());
  });
}

/** What the server does not have yet, and what it refused. */
export function useSending(): { waiting: number; problems: { id: number; text: string }[] } {
  const sending = useLiveQuery(async () => {
    const language = (await getSetting('me'))?.language ?? phoneLanguage();
    return {
      waiting: await db.outbox.count(),
      problems: (await db.problems.filter((row) => !row.read).toArray()).map((row) => ({
        id: row.seq,
        text: problemText(row, texts[language]),
      })),
    };
  });
  return sending ?? { waiting: 0, problems: [] };
}

/** The workout that was just deleted, while Undo is possible. */
export function useUndo(): { id: string; name: string; mine: boolean } | null {
  const undo = useLiveQuery(async () => {
    const workout = await db.workouts.filter((each) => !!each.deleted_at).first();
    const language = (await getSetting('me'))?.language ?? phoneLanguage();
    if (!workout) return null;
    const { id, mine } = workout;
    return { id, name: nameOf(newest(workout), language), mine };
  });
  return undo ?? null;
}

/** True when the server wants a password before it takes anything more from this phone. */
export function useNeedsSignIn(): boolean {
  return useLiveQuery(async () => !!(await getSetting('signed_out'))) ?? false;
}

/** What belongs to this phone and not to the person. */
export type PhoneSettings = { break_seconds: number };
const USUAL: PhoneSettings = { break_seconds: 30 };

export function useSettings(): PhoneSettings {
  return useAnswer('settings', readSettings) ?? USUAL;
}

// The same for the coach, which is not a screen.

export function readMe(): Promise<Me | undefined> {
  return getSetting('me');
}

export async function readSettings(): Promise<PhoneSettings> {
  return { break_seconds: (await getSetting('break_seconds')) ?? USUAL.break_seconds };
}

export function countSessions(): Promise<number> {
  return db.sessions.count();
}

const inApp = new Map(READY.map((workout) => [workout.id, workout]));
/** The texts and the picture of a ready-made one come with the app. The phone may keep older ones. */
const newest = (workout: Workout): Workout => inApp.get(workout.id) ?? workout;

export async function readList(): Promise<ListEntry[]> {
  const rows = await db.list.orderBy('position').toArray();
  const workouts = new Map((await db.workouts.toArray()).map((workout) => [workout.id, workout]));
  const photos = await photoAddresses();
  // Lists from before "both sides" do not say it.
  return rows.flatMap(({ workout_id, position: _, both_sides = false, ...numbers }) => {
    const kept = workouts.get(workout_id);
    if (!kept || kept.deleted_at) return [];
    const workout = newest(kept);
    const photo = workout.mine
      ? (photos.get(workout_id) ?? null)
      : staticAddress(workout.photo_url);
    return [{ workout, ...numbers, both_sides, photo }];
  });
}

function problemText({ change, name }: ProblemRow, text: (typeof texts)['en']): string {
  if (change.kind.startsWith('workout')) return text.problem_workout(name);
  if (change.kind.startsWith('photo')) return text.problem_photo(name);
  if (change.kind === 'list') return text.problem_list;
  return change.kind === 'me' ? text.problem_me : text.problem_session;
}
