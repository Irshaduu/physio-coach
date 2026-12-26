import library from '../../../shared/library.json';
import type { Workout } from '../api/types';

/** The ready-made workouts. They ship with the app, so they are there without internet. */
export const READY: Workout[] = library.workouts.map(({ static_photo, ...workout }) => ({
  ...workout,
  mine: false,
  photo_url: static_photo,
}));

/** "/library/quad-sets.webp" as an address that also works inside the review page. */
export function staticAddress(path: string | null): string | null {
  return path && import.meta.env.BASE_URL + path.replace(/^\//, '');
}
