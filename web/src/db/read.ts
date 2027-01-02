import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import type { Me, Workout } from '../api/types';
import { READY, staticAddress } from './library';
import { photoAddresses } from './photos';
import { answers, type Change, db, getSetting } from './schema';
import type { ListEntry, PastSession } from './types';

// Screens update by themselves when a table changes. undefined always means: still reading.

const AGAIN = 1000;

/**
 * Tells what the tables answer, now and after every change. A phone that was asleep may have cut the app
 * off from them: then what is on the screen stays there, and a second later they are asked again.
 */
function follow<T>(read: () => PromiseLike<T>, tell: (answer: T) => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stop = () => {};
  const ask = () => {
    const watch = liveQuery(async () => {
      try {
        return await read();
      } catch (problem) {
        clearTimeout(timer);
        timer = setTimeout(() => {
          stop();
          ask();
        }, AGAIN);
        throw problem;
      }
    }).subscribe(tell, () => {});
    stop = () => watch.unsubscribe();
  };
  ask();
  return () => {
    clearTimeout(timer);
    stop();
  };
}

/** The same for a screen. `first`: what it shows until the first answer. */
function useTables<T>(read: () => PromiseLike<T>, deps: unknown[] = [], first?: T): T | undefined {
  const [answer, setAnswer] = useState(first);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `read` is another one each time
  useEffect(() => follow(read, setAnswer), deps);
  return answer;
}

/**
 * A screen that opens again shows at once what the tables answered last, and is not empty for a
 * moment: Pause leads from one screen to the other, and nothing may flicker.
 */
function useAnswer<T>(name: string, read: () => Promise<T>): T | undefined {
  const ask = async () => {
    const mine = answers;
    const answer = await read();
    mine.set(name, answer);
    return answer;
  };
  return useTables(ask, [], answers.get(name) as T | undefined);
}

/** My list, in order. */
export function useList(): ListEntry[] | undefined {
  return useAnswer('list', readList);
}

/** One workout of my list. null: it is not in my list. */
export function useWorkout(id: string): ListEntry | null | undefined {
  return useTables(
    async () => (await readList()).find((entry) => entry.workout.id === id) ?? null,
    [id],
  );
}

/** Every session, oldest first. */
export function useSessions(): PastSession[] | undefined {
  return useAnswer('sessions', () => db.sessions.orderBy('started_at').toArray());
}

/** Whether there was a session on this phone before. undefined: still reading. */
export function useHasSessions(): boolean | undefined {
  return useAnswer('has-sessions', async () => (await countSessions()) > 0);
}

/** Whether any session was ever finished. */
export function useFinishedOnce(): boolean {
  return !!useTables(() => db.sessions.filter((each) => each.status === 'finished').first());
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

/** Something that the server refused, and the workout that it is about. */
export type SendingProblem = { id: number; kind: Change['kind']; name: string };

/** What the server does not have yet, and what it refused. */
export function useSending(): { waiting: number; problems: SendingProblem[] } {
  const sending = useTables(async () => ({
    waiting: await db.outbox.count(),
    problems: (await db.problems.filter((row) => !row.read).toArray()).map(
      ({ seq, change, name }) => ({ id: seq, kind: change.kind, name }),
    ),
  }));
  return sending ?? { waiting: 0, problems: [] };
}

/** The workout that was just deleted, while Undo is possible. */
export function useUndo(): { id: string; name: string; mine: boolean } | null {
  const undo = useTables(async () => {
    const workout = await db.workouts.filter((each) => !!each.deleted_at).first();
    if (!workout) return null;
    const { id, mine } = workout;
    return { id, name: newest(workout).name, mine };
  });
  return undo ?? null;
}

/** True when the server wants a password before it takes anything more from this phone. */
export function useNeedsSignIn(): boolean {
  return useTables(async () => !!(await getSetting('signed_out'))) ?? false;
}

/** What somebody has said about the AI. undefined: nobody has asked them yet. */
export function useWantsAi(): boolean | undefined {
  return useAnswer('wants-ai', () => getSetting('wants_ai'));
}

/** What belongs to this phone and not to the person. */
export type PhoneSettings = { break_seconds: number };
const USUAL: PhoneSettings = { break_seconds: 30 };

export function useSettings(): PhoneSettings {
  return useAnswer('settings', readSettings) ?? USUAL;
}

// The same for the coach and the language, which are not screens.

export function readMe(): Promise<Me | undefined> {
  return getSetting('me');
}

export const watchMe = (tell: (me: Me | undefined) => void): (() => void) => follow(readMe, tell);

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
