/** Everything the Coach screen uses. It adds the phone to the engine: screen lock, voice, saving. */
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { type ListEntry, useList, useSettings } from '../db';
import { type Cue, type Item, type RunState, secondsLeft } from '../engine';
import { descriptionOf, type Language, nameOf, useLanguage } from '../text';
import { loadSounds } from '../voice';
import { followPlan } from './follow';
import { getView, getWaiting, lookNow, pause, speakIn, subscribe } from './session';
import { itemsOf as itemsOfList, stepsOf } from './steps';

export { endedSession } from './ended';
// Call startSession and continueSession directly in the tap, with nothing awaited before them: they
// unlock the voice, and iPhones allow that only inside a tap.
export {
  continueSession,
  goBack, // for six seconds after a skip
  pause,
  skip, // goes to the next exercise
  startSession, // ends a session that was left open
  stop, // ends the session that waits, and saves it
} from './session';

export type RunView = {
  state: RunState;
  cue: Cue;
  items: Item[];
  seconds_left: number;
};

const AFTER_THE_SCREEN = 1500; // the sounds are fetched a little later than the first screen
let began: number | undefined; // on a slow line the app and its words take long to come
const AGAIN = 10_000; // when one of them did not come

let watching = 0; // how many places show the session

/** Names and descriptions in the language of the screens. */
function named(items: Item[], language: Language): Item[] {
  return items.map((item) => ({
    ...item,
    name: nameOf({ ...item, id: item.workout_id }, language),
    description: descriptionOf({ ...item, id: item.workout_id }, language),
  }));
}

/** The plan as the coach goes through it. */
export const itemsOf = (list: ListEntry[], language: Language): Item[] =>
  named(itemsOfList(list), language);

/**
 * The session on the Coach screen, also after its end, or null when there is none. Leaving the
 * screen pauses, so the screen need not.
 */
export function useRun(): RunView | null {
  const view = useSyncExternalStore(subscribe, getView);
  useEffect(watch, []);
  const language = useLanguage();
  const stored = view?.items;
  const items = useMemo(() => stored && named(stored, language), [stored, language]);
  return useMemo(() => (view && items ? { ...view, items } : null), [view, items]);
}

/** The voice of the whole app: the language of the screens, and the sounds for the plan of now. */
export function useVoice(): void {
  const language = useLanguage();
  const list = useList();
  useEffect(() => speakIn(language), [language]);
  useEffect(() => {
    if (!list) return;
    let isOver = false;
    let timer = 0;
    const load = async () => {
      clearTimeout(timer);
      const isThere = await loadSounds(language, itemsOfList(list));
      clearTimeout(timer);
      if (!isThere && !isOver && navigator.onLine) timer = window.setTimeout(load, AGAIN);
    };
    began ??= performance.now();
    timer = window.setTimeout(load, AFTER_THE_SCREEN - (performance.now() - began));
    window.addEventListener('online', load);
    return () => {
      isOver = true;
      clearTimeout(timer);
      window.removeEventListener('online', load);
    };
  }, [language, list]);
}

/** React may take a screen away and put it back at once. Only when it stays away, that is leaving. */
function watch(): () => void {
  watching++;
  return () => {
    watching--;
    queueMicrotask(() => {
      if (!watching) pause();
    });
  };
}

/** A session that waits, as it will go on. */
export type OpenSession = {
  items: Item[];
  done: number[];
  /** Where it goes on. */
  cue: Cue;
  seconds_left: number;
  /** The phone had stopped the app, nobody pressed Pause. */
  away: boolean;
};

/**
 * The session that waits for Continue, with the plan as it is now. Null when there is none, and
 * undefined while the phone is still asked.
 */
export function useOpenSession(): OpenSession | null | undefined {
  const waiting = useSyncExternalStore(subscribe, getWaiting);
  const list = useList();
  const { break_seconds } = useSettings();
  const language = useLanguage();
  useEffect(lookNow, []);
  return useMemo(() => {
    if (!waiting) return waiting;
    if (!list) return;
    const { items, done, index, ...run } = followPlan(waiting.run, list, break_seconds);
    const cues = stepsOf({ ...run, items });
    const cue = cues[index];
    if (!items.length || !cue) return null; // nothing was done, and nothing is left to do
    return {
      ...{ items: named(items, language), done, cue },
      ...{ seconds_left: secondsLeft(cues, index), away: waiting.away },
    };
  }, [waiting, list, break_seconds, language]);
}

/** How long the whole list takes, for "about 62 min". */
export function useListMinutes(list: ListEntry[] | undefined): number {
  const { break_seconds } = useSettings();
  return useMemo(() => {
    if (!list?.length) return 0;
    return Math.max(
      1,
      Math.round(secondsLeft(stepsOf({ items: itemsOfList(list), break_seconds, nth: 1 }), 0) / 60),
    );
  }, [list, break_seconds]);
}
