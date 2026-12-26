/** Pure logic: no React, no browser, no tables. The clock and the voice are passed in. */
import { notBuilt } from '../not-built';
import type { Cue, CueOptions, Item, Runner, RunnerOptions } from './types';

export type * from './types';

/** Turns the list into steps. */
export function buildCues(_items: Item[], _options: CueOptions): Cue[] {
  return notBuilt('buildCues');
}

/** Where Skip goes from this step: the next workout's intro, or the end. */
export function skipFrom(_cues: Cue[], _index: number): number {
  return notBuilt('skipFrom');
}

/** The time left from this step: the timed steps, plus speech at 2.5 words a second. */
export function secondsLeft(_cues: Cue[], _index: number): number {
  return notBuilt('secondsLeft');
}

export function createRunner(_options: RunnerOptions): Runner {
  return notBuilt('createRunner');
}
