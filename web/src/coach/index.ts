/** Everything the Coach screen uses. It adds the phone to the engine: screen lock, voice, saving. */
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { type ListEntry, useList, useSettings } from '../db';
import { type Cue, type Item, type RunState, repsOf, secondsLeft } from '../engine';
import { useLanguage } from '../text';
import { loadSounds, textOf } from '../voice';
import { getOpen, getView, look, pause, speakIn, subscribe } from './session';
import { itemsOf, stepsOf } from './steps';

export { endedSession } from './ended';
// Call startSession, continueSession and resume directly in the tap, with nothing awaited before
// them: they unlock the voice, and iPhones allow that only inside a tap.
export {
  continueSession,
  goBack, // for six seconds after a skip
  pause,
  resume,
  skip, // goes to the next workout
  startSession, // ends a session that was left open
  stop, // ends the session and saves it
} from './session';

export type RunView = {
  state: RunState;
  cue: Cue;
  items: Item[];
  seconds_left: number;
};

const AFTER_THE_SCREEN = 1500; // the sounds are fetched a little later than the screen

let watching = 0; // how many places show the session

/**
 * The session on the Coach screen, also after its end. Null when there is none, and for a moment
 * after startSession and continueSession. Leaving the screen pauses, so the screen need not.
 */
export function useRun(): RunView | null {
  const view = useSyncExternalStore(subscribe, getView);
  useEffect(watch, []);
  const language = useLanguage();
  const stored = view?.items;
  const items = useMemo(() => {
    const words = { language, items: stored ?? [] };
    return stored?.map((item) => ({
      ...item,
      name: textOf({ say: 'name', workout_id: item.workout_id }, words),
      description: textOf({ say: 'description', workout_id: item.workout_id }, words),
    }));
  }, [stored, language]);
  return useMemo(() => (view && items ? { ...view, items } : null), [view, items]);
}

/** The voice of the whole app: the language of the screens, and the sounds for the plan of now. */
export function useVoice(): void {
  const language = useLanguage();
  const list = useList();
  useEffect(() => speakIn(language), [language]);
  useEffect(() => {
    if (!list) return;
    const timer = setTimeout(() => void loadSounds(language, itemsOf(list)), AFTER_THE_SCREEN);
    return () => clearTimeout(timer);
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

/** A session that was left open, for Continue: "Quad sets, 7 of 20". */
export function useOpenSession(): {
  workout_id: string;
  name: string;
  done: number;
  target: number;
} | null {
  const open = useSyncExternalStore(subscribe, getOpen);
  const language = useLanguage();
  useEffect(() => void look(), []);
  if (!open) return null;
  const { item, done } = open;
  const line = { say: 'name', workout_id: item.workout_id } as const;
  return {
    workout_id: item.workout_id,
    name: textOf(line, { language, items: [item] }),
    done,
    target: repsOf(item),
  };
}

/** How long the whole list takes, for "about 62 min". */
export function useListMinutes(list: ListEntry[] | undefined): number {
  const { break_seconds } = useSettings();
  return useMemo(() => {
    if (!list?.length) return 0;
    return Math.max(1, Math.round(secondsLeft(stepsOf(itemsOf(list), { break_seconds }), 0) / 60));
  }, [list, break_seconds]);
}
