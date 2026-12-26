import type { Workout } from '../api/types';
import { EXERCISES, picturePath } from '../library';

/** The ready-made workouts, in the form in which the server sends them, too. */
export const READY: Workout[] = EXERCISES.map((exercise) => ({
  id: exercise.id,
  mine: false,
  name: exercise.name,
  name_ml: exercise.name_ml,
  description: exercise.description,
  description_ml: exercise.description_ml,
  body_part: exercise.body_part,
  photo_url: picturePath(exercise),
  suggested: exercise.suggested,
}));

/** "/library/quad-set.svg" as an address that also works inside the review page. */
export function staticAddress(path: string | null): string | null {
  return path && import.meta.env.BASE_URL + path.replace(/^\//, '');
}
