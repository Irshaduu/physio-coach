/** The ready-made exercises. They ship with the app, so they are there without internet. */
import balance from '../../../shared/library/balance.json';
import elbow from '../../../shared/library/elbow.json';
import foot from '../../../shared/library/foot.json';
import hand from '../../../shared/library/hand.json';
import hip from '../../../shared/library/hip.json';
import index from '../../../shared/library/index.json';
import knee from '../../../shared/library/knee.json';
import lowerBack from '../../../shared/library/lower-back.json';
import neck from '../../../shared/library/neck.json';
import shoulder from '../../../shared/library/shoulder.json';
import upperBack from '../../../shared/library/upper-back.json';
import type { Numbers } from '../api/types';

/** While the seconds count: there and back, round and round, or once, slowly. Otherwise it is held. */
export type Moves = 'back' | 'round' | 'slow';

export type Exercise = {
  id: string;
  slug: string;
  body_part: string;
  name: string;
  name_ml: string;
  /** What physiotherapists call it. */
  also: string;
  /** Short, because the coach says it. */
  description: string;
  description_ml: string;
  steps: string[];
  steps_ml: string[];
  feel: string;
  feel_ml: string;
  careful: string;
  careful_ml: string;
  needs: Need[];
  /** Done with one side and then with the other. */
  sided: boolean;
  moves?: Moves;
  suggested: Numbers;
};

export type Need =
  | 'ball'
  | 'band'
  | 'bed'
  | 'chair'
  | 'cushion'
  | 'door'
  | 'mat'
  | 'step'
  | 'stick'
  | 'table'
  | 'towel'
  | 'wall'
  | 'weight';

export type BodyPart = { id: string; name: string; name_ml: string; position: number };

/** Exercises that go well together. */
export type ExerciseSet = {
  id: string;
  body_part: string;
  name: string;
  name_ml: string;
  note: string;
  note_ml: string;
  /** Their slugs, in order. */
  workouts: string[];
};

type PartFile = { body_part: string; workouts: Omit<Exercise, 'body_part'>[] };
const FILES = [neck, shoulder, elbow, hand, upperBack, lowerBack, hip, knee, foot, balance];

export const BODY_PARTS: BodyPart[] = index.body_parts;
export const SETS: ExerciseSet[] = index.sets;
/** What an own exercise starts with. */
export const STARTING_NUMBERS: Numbers = index.starting_numbers;

export const EXERCISES: Exercise[] = (FILES as PartFile[]).flatMap(({ body_part, workouts }) =>
  workouts.map((workout) => ({ ...workout, body_part })),
);

const byId = new Map(EXERCISES.map((exercise) => [exercise.id, exercise]));
const bySlug = new Map(EXERCISES.map((exercise) => [exercise.slug, exercise]));

/** Undefined for somebody's own exercise. */
export const exerciseOf = (id: string): Exercise | undefined => byId.get(id);
export const exercisesOf = (set: ExerciseSet): Exercise[] =>
  set.workouts.flatMap((slug) => bySlug.get(slug) ?? []);
export const picturePath = ({ slug }: Exercise) => `/library/${slug}.svg`;
/** For an own exercise without a photo: its part of the body. */
export const partPath = (part: string) => `/library/part-${part}.svg`;
