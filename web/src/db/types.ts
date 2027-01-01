import type { Problem, SessionItem, SessionTotal, Workout } from '../api/types';

/** One line of my list, ready to show. `photo` works in <img src>. */
export type ListEntry = {
  workout: Workout;
  reps: number;
  hold_seconds: number;
  rest_seconds: number;
  /** First one side, then the other. */
  both_sides: boolean;
  photo: string | null;
};

/** A session that has ended. What was done of each workout is only known where it was made. */
export type PastSession = SessionTotal & { items?: SessionItem[] };

/** The form for a workout. Its `id` is made when the form opens, so a double tap saves once. */
export type WorkoutDraft = {
  id: string;
  name: string;
  description: string;
  body_part?: string | null;
  reps: number;
  hold_seconds: number;
  rest_seconds: number;
  both_sides?: boolean;
};

/** The photo of a form that is not saved yet. undefined: as it was. null: removed. */
export type DraftPhoto = { type: string; bytes: ArrayBuffer } | null | undefined;

/** How something that needs the server ended. */
export type Outcome =
  | { ok: true }
  | {
      ok: false;
      code:
        | Problem['code']
        | 'no_internet'
        | 'not_sent' // my own changes could not be sent first, so nothing was done
        | 'others_waiting'; // changes of another account wait here: ask, then call with drop: true
      field?: string | null;
    };
