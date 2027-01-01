/** A session for the tests of its screen. The test itself says `vi.mock('../coach')`. */
import { vi } from 'vitest';
import * as coach from '../coach';
import type { Cue, Item, RunState } from '../engine';

export const item = (name: string, more: Partial<Item> = {}): Item => ({
  workout_id: name,
  name,
  description: '',
  body_part: null,
  reps: 20,
  hold_seconds: 10,
  rest_seconds: 5,
  ...more,
});

/** Two exercises. `more`: what is different about both of them. */
export const two = (more: Partial<Item> = {}) => [
  item('Quad sets', more),
  item('Wrist curl', more),
];

const HOLD: Cue = {
  phase: 'hold',
  item: 1,
  side: 1,
  rep: 3,
  second: 7,
  of: 10,
  say: [{ say: 'count', n: 7 }],
  wait: 'clock',
  counts: false,
  done: 2,
};
const RUNNING: RunState = {
  status: 'running',
  index: 40,
  done: [20, 2],
  can_go_back: false,
  away: false,
};

/** What the coach does now: second 7 of the third time of the second exercise, if nothing else is said. */
export function run(cue: Partial<Cue> = {}, state: Partial<RunState> = {}, { items = two() } = {}) {
  vi.mocked(coach.continueSession).mockResolvedValue();
  vi.mocked(coach.useRun).mockReturnValue({
    state: { ...RUNNING, ...state },
    cue: { ...HOLD, ...cue },
    items,
    seconds_left: 610,
  });
}

/** A session that waits on Home before that same time, or none. */
export function waits(cue: Partial<Cue> | null = {}, more: Partial<coach.OpenSession> = {}) {
  const at: Cue = { ...HOLD, phase: 'ready', second: 0, say: [], wait: 'voice', ...cue };
  vi.mocked(coach.useOpenSession).mockReturnValue(
    cue && {
      ...{ items: two(), done: [20, 2], cue: at, seconds_left: 610, away: false },
      ...more,
    },
  );
}
