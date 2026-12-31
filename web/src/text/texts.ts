/** The words of each language that the app has at the moment, and how to get those of another one. */
import { EXERCISES, type Exercise, type ExerciseSet } from '../library';
import { words as english } from './en';
import { isLanguage, LANGUAGES, type Language } from './languages';
import type { ExerciseWords, LanguageFile } from './types';

export type { Language } from './languages';
export type { Texts } from './types';

/** A language as the app uses it: all of the library by its id. */
export type LanguageWords = Omit<LanguageFile, 'library'> & {
  names: Map<string, string>; // of the exercises, the parts of the body and the sets
  notes: Map<string, string>; // of the sets
  exercises: Map<string, ExerciseWords>;
};

function byId({ library, ...file }: LanguageFile): LanguageWords {
  const sets = Object.entries(library.sets);
  const exercises = EXERCISES.flatMap(({ id, slug }) => {
    const words = library.exercises[slug];
    return words ? [[id, words] as const] : [];
  });
  return {
    ...file,
    names: new Map([
      ...Object.entries(library.body_parts),
      ...sets.map(([id, { name }]) => [id, name] as const),
      ...exercises.map(([id, { name }]) => [id, name] as const),
    ]),
    notes: new Map(sets.map(([id, { note }]) => [id, note])),
    exercises: new Map(exercises),
  };
}

const ENGLISH = byId(english);
const there = new Map<Language, LanguageWords>([['en', ENGLISH]]);
const coming = new Map<Language, Promise<boolean>>();
const listeners = new Set<() => void>();

/** English for a language whose words are not there. */
export const wordsOf = (language: Language): LanguageWords => there.get(language) ?? ENGLISH;
export const isThere = (language: Language): boolean => there.has(language);

export function onNewWords(tell: () => void): () => void {
  listeners.add(tell);
  return () => listeners.delete(tell);
}

export function learn(language: Language, file: LanguageFile): void {
  there.set(language, byId(file));
  for (const tell of listeners) tell();
}

/** Gets the words of a language. False: they did not come. Then everything stays as it is. */
export function fetchLanguage(language: Language): Promise<boolean> {
  if (there.has(language)) return Promise.resolve(true);
  const asked =
    coming.get(language) ??
    LANGUAGES[language]
      .load()
      .then(
        (file) => {
          learn(language, file);
          return true;
        },
        () => false, // no internet, or the host has a newer version of the app by now
      )
      .finally(() => coming.delete(language));
  coming.set(language, asked);
  return asked;
}

/** The first language of the phone that the app has, otherwise English. */
export function phoneLanguage(): Language {
  return navigator.languages.map((each) => each.slice(0, 2).toLowerCase()).find(isLanguage) ?? 'en';
}

type Named = { id: string; name: string };
/** The name to show and to say. What somebody has made has only the one that they typed. */
export const nameOf = ({ id, name }: Named, language: Language): string =>
  wordsOf(language).names.get(id) ?? name;

export const descriptionOf = (
  { id, description }: { id: string; description: string },
  language: Language,
): string => wordsOf(language).exercises.get(id)?.description ?? description;

/** All that there is to read about a ready-made exercise. */
export const aboutOf = (exercise: Exercise, language: Language): ExerciseWords =>
  wordsOf(language).exercises.get(exercise.id) ?? exercise;

export const noteOf = ({ id, note }: ExerciseSet, language: Language): string =>
  wordsOf(language).notes.get(id) ?? note;
