import type { Workout } from '../api/types';
import type { Exercise } from '../library';
import { en } from './en';
import { ml } from './ml';

export type Language = 'en' | 'ml';
export type Texts = typeof en;

export const texts: Record<Language, Texts> = { en, ml };

/** The first language: Malayalam if the phone is set to it, otherwise English. */
export function phoneLanguage(): Language {
  return navigator.language.toLowerCase().startsWith('ml') ? 'ml' : 'en';
}

/** The name to show and to say. Only ready-made workouts have a second, Malayalam one. */
export function workoutName(workout: Workout, language: Language): string {
  return (language === 'ml' && workout.name_ml) || workout.name;
}

export function exerciseName(exercise: Exercise, language: Language): string {
  return (language === 'ml' && exercise.name_ml) || exercise.name;
}

export function workoutDescription(workout: Workout, language: Language): string {
  return (language === 'ml' && workout.description_ml) || workout.description;
}
