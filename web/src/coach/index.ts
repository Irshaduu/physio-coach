/** Everything the Coach screen uses. It adds the phone to the engine: screen lock, voice, saving. */
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { type ListEntry, useList, useMe, useSettings } from '../db';
import { type Cue, type Item, type RunState, repsOf, secondsLeft } from '../engine';
import { useLanguage } from '../text';
import { loadFixedClips, textOf, wholeText } from '../voice';
import { getOpen, getView, look, pause, subscribe } from './session';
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
  tryVoice,
} from './session';

export type RunView = {
  state: RunState;
  cue: Cue;
  items: Item[];
  spoken: string; // the line being said, to show on screen
  seconds_left: number;
};

const AFTER_THE_SCREEN = 1500;

let watching = 0; // how many places show the session

/**
 * The session on the Coach screen, also after its end. Null when there is none, and for a moment
 * after startSession and continueSession. Leaving the screen pauses, so the screen need not.
 */
export function useRun(): RunView | null {
  const view = useSyncExternalStore(subscribe, getView);
  useEffect(watch, []);
  const language = useLanguage();
  const person = useMe()?.name ?? '';
  const stored = view?.items;
  const items = useMemo(() => {
    const words = { language, person, items: stored ?? [] };
    return stored?.map((item) => ({
      ...item,
      name: textOf({ say: 'name', workout_id: item.workout_id }, words),
      description: textOf({ say: 'description', workout_id: item.workout_id }, words),
    }));
  }, [stored, language, person]);
  // Somebody may change to Malayalam in the middle of a session.
  useEffect(() => {
    if (language !== 'ml' || !stored) return;
    void loadFixedClips(stored.map(({ workout_id }) => workout_id));
  }, [language, stored]);
  return useMemo(() => {
    if (!view || !items) return null;
    const { cue } = view;
    const spoken = cue.wait === 'voice' ? wholeText(cue.say, { language, person, items }) : '';
    return { ...view, items, spoken };
  }, [view, items, language, person]);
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
  const mine = useList()
    ?.map(({ workout }) => workout.id)
    .join();
  // The first screen uses this, so here is the place to get the Malayalam voice, a little later.
  useEffect(() => {
    if (language !== 'ml' || mine === undefined) return;
    const timer = setTimeout(() => void loadFixedClips(mine.split(',')), AFTER_THE_SCREEN);
    return () => clearTimeout(timer);
  }, [language, mine]);
  if (!open) return null;
  const { item, done } = open;
  const line = { say: 'name', workout_id: item.workout_id } as const;
  return {
    workout_id: item.workout_id,
    name: textOf(line, { language, person: '', items: [item] }),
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
