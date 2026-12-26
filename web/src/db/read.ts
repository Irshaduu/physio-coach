import { useLiveQuery } from 'dexie-react-hooks';
import type { Me, SessionTotal, Workout } from '../api/types';
import { phoneLanguage, texts, workoutName } from '../text/texts';
import { READY, staticAddress } from './library';
import { photoAddresses } from './photos';
import { db, getSetting, type ProblemRow } from './schema';
import type { ListEntry } from './types';

// Screens update by themselves when a table changes. undefined always means: still reading.

/** My list, in order. */
export function useList(): ListEntry[] | undefined {
  return useLiveQuery(readList);
}

/** One workout of my list. null: it is not in my list. */
export function useWorkout(id: string): ListEntry | null | undefined {
  return useLiveQuery(
    async () => (await readList()).find((entry) => entry.workout.id === id) ?? null,
    [id],
  );
}

/** The ready-made workouts that are not in my list. */
export function useReady(): Workout[] | undefined {
  return useLiveQuery(async () => {
    const mine = new Set((await readList()).map((entry) => entry.workout.id));
    return READY.filter((workout) => !mine.has(workout.id)).map((workout) => ({
      ...workout,
      photo_url: staticAddress(workout.photo_url),
    }));
  });
}

/** Every session, oldest first. */
export function useSessions(): SessionTotal[] | undefined {
  return useLiveQuery(() => db.sessions.orderBy('started_at').toArray());
}

/** Whether any session was ever finished. */
export function useFinishedOnce(): boolean {
  return !!useLiveQuery(() => db.sessions.filter((each) => each.status === 'finished').first());
}

export function useMe(): Me | undefined {
  return useLiveQuery(readMe);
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
export function useUndo(): { id: string; name: string } | null {
  const undo = useLiveQuery(async () => {
    const workout = await db.workouts.filter((each) => !!each.deleted_at).first();
    const language = (await getSetting('me'))?.language ?? phoneLanguage();
    return workout ? { id: workout.id, name: workoutName(workout, language) } : null;
  });
  return undo ?? null;
}

/** True when the server wants a password before it takes anything more from this phone. */
export function useNeedsSignIn(): boolean {
  return useLiveQuery(async () => !!(await getSetting('signed_out'))) ?? false;
}

export function useSettings(): { voice: string | null; speed: number } {
  return useLiveQuery(readSettings) ?? { voice: null, speed: 1 };
}

// The same for the coach, which is not a screen.

export function readMe(): Promise<Me | undefined> {
  return getSetting('me');
}

export async function readSettings(): Promise<{ voice: string | null; speed: number }> {
  return {
    voice: (await getSetting('voice')) ?? null,
    speed: (await getSetting('speed')) ?? 1,
  };
}

export async function hasSessions(): Promise<boolean> {
  return (await db.sessions.count()) > 0;
}

export async function readList(): Promise<ListEntry[]> {
  const rows = await db.list.orderBy('position').toArray();
  const workouts = new Map((await db.workouts.toArray()).map((workout) => [workout.id, workout]));
  const photos = await photoAddresses();
  return rows.flatMap(({ workout_id, position: _, ...numbers }) => {
    const workout = workouts.get(workout_id);
    if (!workout || workout.deleted_at) return [];
    const photo = workout.mine
      ? (photos.get(workout_id) ?? null)
      : staticAddress(workout.photo_url);
    return [{ workout, ...numbers, photo }];
  });
}

function problemText({ change, name }: ProblemRow, text: (typeof texts)['en']): string {
  if (change.kind.startsWith('workout')) return text.problem_workout(name);
  if (change.kind.startsWith('photo')) return text.problem_photo(name);
  if (change.kind === 'list') return text.problem_list;
  return change.kind === 'me' ? text.problem_me : text.problem_session;
}
