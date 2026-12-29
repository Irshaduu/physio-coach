/** Where somebody goes on after the app was closed. */
import { describe, expect, it } from 'vitest';
import type { Item, Phase } from '../engine';
import { lines } from '../voice/lines';
import { comeBackTo, stepsOf } from './steps';

const item = (both_sides: boolean): Item => ({
  ...{ workout_id: 'leg-raise', name: 'Leg raise', description: '', body_part: null },
  ...{ reps: 2, hold_seconds: 3, rest_seconds: 2, both_sides },
});
const cues = stepsOf({ items: [item(false), item(true)], break_seconds: 10, nth: 1 });

/** The first step of this phase in the second exercise, and what comes back for each second of it. */
function from(phase: Phase, side: 1 | 2 = 1) {
  const all = cues.flatMap((cue, index) =>
    cue.phase === phase && cue.item === 1 && cue.side === side ? [index] : [],
  );
  return { first: all[0], back: new Set(all.map((index) => comeBackTo(cues, index))) };
}

describe('coming back to a session', () => {
  it('starts a repetition again that was cut off', () => {
    const { back } = from('hold', 2);
    const phases = [...back].map((index) => cues[index]);
    expect(phases).toMatchObject([
      { phase: 'ready', side: 2, rep: 1 },
      { phase: 'ready', side: 2, rep: 2 },
    ]);
  });

  it('does not make anybody rest a second time', () => {
    const { back } = from('break');
    expect([...back].map((index) => cues[index])).toMatchObject([{ phase: 'intro', item: 1 }]);
  });

  it('says again that it is the other side, from any second of the change', () => {
    const { first, back } = from('switch', 2);
    expect([...back]).toEqual([first]);
    expect(cues[first as number]?.say).toEqual([{ say: 'phrase', phrase: lines.other_side }]);
  });
});
