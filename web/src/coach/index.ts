/** Everything the Coach screen uses. It adds the phone to the engine: screen lock, voice, saving. */
import type { Cue, Item, RunState } from '../engine';
import { notBuilt } from '../not-built';

export type RunView = {
  state: RunState;
  cue: Cue;
  items: Item[];
  spoken: string; // the line being said, to show on screen
  seconds_left: number;
};

/** The session on the Coach screen, or null. */
export function useRun(): RunView | null {
  return null;
}

/** A session that was left open, for Continue: "Quad sets, 7 of 20". */
export function useOpenSession(): { name: string; done: number; target: number } | null {
  return null;
}

/** How long the whole list takes, for "about 62 min". */
export function useListMinutes(): number {
  return 0;
}

// Call these three directly in the tap, with nothing awaited before them: they unlock the voice,
// and iPhones allow that only inside a tap.
export function startSession(): void {
  notBuilt('startSession');
}
export function continueSession(): void {
  notBuilt('continueSession');
}
export function resume(): void {
  notBuilt('resume');
}

export function pause(): void {
  notBuilt('pause');
}
/** Goes to the next workout. Offers goBack for six seconds. */
export function skip(): void {
  notBuilt('skip');
}
export function goBack(): void {
  notBuilt('goBack');
}
/** Ends the session and saves it. */
export function stop(): void {
  notBuilt('stop');
}
