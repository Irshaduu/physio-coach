import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import type { Me, Workout } from '../api/types';
import { READY, staticAddress } from './library';
import { photoAddresses } from './photos';
import { answers, type Change, db, forgetAnswers, getSetting, openAgain } from './schema';
import type { ListEntry, PastSession } from './types';

// Screens update by themselves when a table changes. undefined always means: still reading.

const AGAIN = 1000;
const ENOUGH = 5;

/**
 * Tells what the tables answer, now and after every change. A phone that was asleep may have cut the app
 * off from them: then what is on the screen stays there, and a second later they are asked again.
 * `giveUp` hears of it when that did not help for a while.
 */
function follow<T>(
  read: () => PromiseLike<T>,
  tell: (answer: T) => void,
  giveUp = (_: unknown) => {},
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stop = () => {};
  let isOver = false;
  let failures = 0;
  const ask = () => {
    const watch = liveQuery(async () => {
      try {
        return await read();
      } catch (problem) {
        clearTimeout(timer);
        timer = setTimeout(again, AGAIN);
        if (++failures === ENOUGH) giveUp(problem);
        throw problem;
      }
    }).subscribe(tell, () => {});
    stop = () => watch.unsubscribe();
  };
  const again = async () => {
    stop();
    await openAgain();
    if (!isOver) ask();
  };
  ask();
  return () => {
    isOver = true;
    clearTimeout(timer);
    stop();
  };
}

type How<T> = {
  deps?: unknown[];
  /** What a screen shows until the first answer. */
  first?: T;
  /** Nothing is on the page without it. So it says after a while what is wrong, and has a way on. */
  isNeeded?: boolean;
};

/** The same for a screen. */
function useTables<T>(
  read: () => PromiseLike<T>,
  { deps = [], first, isNeeded }: How<T> = {},
): T | undefined {
  const [answer, setAnswer] = useState(first);
  const [problem, setProblem] = useState<unknown>();
  // biome-ignore lint/correctness/useExhaustiveDependencies: `read` is another one each time
  useEffect(() => follow(read, setAnswer, setProblem), deps);
  if (isNeeded && problem && answer === undefined) throw problem; // for Mishap
  return answer;
}

/**
 * A screen that opens again shows at once what the tables answered last, and is not empty for a
 * moment: Pause leads from one screen to the other, and nothing may flicker.
 */
function useAnswer<T>(name: string, read: () => Promise<T>, isNeeded = false): T | undefined {
  const ask = async () => {
    const mine = answers;
    const answer = await read();
    mine.set(name, answer);
    return answer;
  };
  return useTables(ask, { first: answers.get(name) as T | undefined, isNeeded });
}

// `isNeeded` in these: the page is about it, and empty without it. Everywhere else it only helps.

/** My list, in order. */
export function useList(isNeeded = false): ListEntry[] | undefined {
  return useAnswer('list', readList, isNeeded);
}

/** One workout of my list. null: it is not in my list. */
export function useWorkout(id: string, isNeeded = false): ListEntry | null | undefined {
  const ask = async () => (await readList()).find((entry) => entry.workout.id === id) ?? null;
  return useTables(ask, { deps: [id], isNeeded });
}

/** Every session, oldest first. */
export function useSessions(isNeeded = false): PastSession[] | undefined {
  return useAnswer('sessions', () => db.sessions.orderBy('started_at').toArray(), isNeeded);
}

/** Whether there was a session on this phone before. undefined: still reading. */
export function useHasSessions(): boolean | undefined {
  return useAnswer('has-sessions', async () => (await countSessions()) > 0);
}

export function useMe(isNeeded = false): Me | undefined {
  return useAnswer('me', readMe, isNeeded);
}

/** Nobody has chosen on this phone how to go on: the first page asks. undefined: still reading. */
export function useIsNew(isNeeded = false): boolean | undefined {
  const ask = async () => {
    if ((await readMe())?.is_guest === false || (await getSetting('entered'))) return false;
    return !(await db.list.count()) && !(await countSessions());
  };
  return useAnswer('new', ask, isNeeded);
}

/** Something that the server refused, and the workout that it is about. */
export type SendingProblem = { id: number; kind: Change['kind']; name: string };

type Sending = { waiting: number; problems: SendingProblem[] };
const ALL_SENT: Sending = { waiting: 0, problems: [] };

/** What the server does not have yet, and what it refused. */
export function useSending(): Sending {
  const ask = async () => ({
    waiting: await db.outbox.count(),
    problems: (await db.problems.filter((row) => !row.read).toArray()).map(
      ({ seq, change, name }) => ({ id: seq, kind: change.kind, name }),
    ),
  });
  return useTables(ask) ?? ALL_SENT;
}

type Undo = { id: string; name: string; mine: boolean };

/** The workout that was just deleted, while Undo is possible. */
export function useUndo(): Undo | null {
  const ask = async () => {
    const workout = await db.workouts.filter((each) => !!each.deleted_at).first();
    if (!workout) return null;
    const { id, mine } = workout;
    return { id, name: newest(workout).name, mine };
  };
  return useTables<Undo | null>(ask) ?? null;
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

/** Another tab can give this phone to somebody else. Then this one forgets the person before, too. */
export function forgetWithOthers(): void {
  let known: string | undefined;
  follow(
    async () => (await getSetting('phone_id')) ?? '',
    (id) => {
      if (known !== undefined && id !== known) forgetAnswers();
      known = id;
    },
  );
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
