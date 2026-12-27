import type { Workout } from '../api/types';
import { en } from './en';
import { ml } from './ml';

export type Language = 'en' | 'ml';
export type Texts = typeof en;

export const texts: Record<Language, Texts> = { en, ml };

/** The first language: Malayalam if the phone is set to it, otherwise English. */
export function phoneLanguage(): Language {
  return navigator.language.toLowerCase().startsWith('ml') ? 'ml' : 'en';
}

/** The name to show and to say. What somebody has made has only the one that they typed. */
export function nameOf(what: { name: string; name_ml?: string }, language: Language): string {
  return (language === 'ml' && what.name_ml) || what.name;
}

export function workoutDescription(workout: Workout, language: Language): string {
  return (language === 'ml' && workout.description_ml) || workout.description;
}
