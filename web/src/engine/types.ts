/** The coach's contract: a session is one flat list of steps ("cues"), made before it starts. */
import type { Moves } from '../library';
import type { Phrase } from '../voice/lines';

export type Item = {
  workout_id: string;
  name: string;
  description: string;
  body_part: string | null;
  reps: number;
  hold_seconds: number;
  rest_seconds: number;
  both_sides?: boolean; // all reps with one side, then all with the other
  moves?: Moves; // it goes on while the seconds count, instead of being held
  own?: boolean; // somebody made it, so there is no sound of its name
};

/** One spoken sentence. The voice knows how to say it in each language. */
export type Line =
  | { say: 'phrase'; phrase: Phrase; shown?: true } // shown: also on the screen
  | { say: 'exercise'; n: number } // "Exercise 2."
  | { say: 'time'; n: number } // "Number 3."
  | { say: 'count'; n: number } // a second of a hold
  | { say: 'name' | 'description'; workout_id: string }
  | { say: 'nothing'; seconds: number };

export type Phase = 'intro' | 'ready' | 'hold' | 'relax' | 'switch' | 'break' | 'done';

export type Cue = {
  phase: Phase;
  item: number; // which workout, from 0. In a break: the next one
  side: 1 | 2; // 2 after changing sides
  rep: number; // of this side; 0 before the first
  second: number; // the big number; 0 = show none
  of: number; // length of this phase in seconds, for the ring
  say: Line[]; // in order; may be empty
  wait: 'voice' | 'clock'; // goes on after the voice, or after exactly one second
  done: number; // how many reps of this workout are finished after this step, on both sides
  counts: boolean; // true on the step that completes a rep
};

/** `after` gives back a function that cancels it. */
export type Clock = { now(): number; after(ms: number, run: () => void): () => void };

/** `say` never fails and always ends. */
export type Speaker = { say(lines: Line[]): Promise<void>; silence(): void };

export type RunState = {
  status: 'running' | 'paused' | 'finished' | 'stopped';
  index: number;
  done: number[]; // reps done, one number for each workout
  can_go_back: boolean; // true for six seconds after a skip
  away: boolean; // paused because the phone had stopped the app
};

/** What the phone keeps of a running session. */
export type Run = {
  phone_id: string; // from readPhoneId(): nobody else ever sees this run
  session_id: string;
  started_at: string;
  utc_offset_minutes: number;
  items: Item[];
  first_session: boolean; // it began with the safety line, one step more
  break_seconds?: number; // as it was when it started; 60 in older ones
  nth?: number; // how many sessions there were before
  index: number;
  done: number[];
  last_active_at: string;
};

export type CueOptions = {
  breakSeconds: number;
  firstSession: boolean; // begins with the safety line
  session: number; // how many there were before: every session has other kind words
};

export type RunnerOptions = {
  cues: Cue[];
  clock: Clock;
  speaker: Speaker;
  onChange(state: RunState): void;
};

export type Runner = {
  start(from?: { index: number; done: number[] }, before?: Line[]): void; // `before` is said first
  pause(): void;
  resume(): void;
  skip(): void;
  goBack(): void;
  stop(): void;
};
