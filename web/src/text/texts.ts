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

/** English for a language whose words are not there. */
export const wordsOf = (language: Language): LanguageWords => there.get(language) ?? ENGLISH;

export function learn(language: Language, file: LanguageFile): void {
  there.set(language, byId(file));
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

/** The quick memory of the browser. Some keep nothing there: then the app opens in that of the phone. */
function remember(key: string, language: Language | null): void {
  try {
    if (language) localStorage.setItem(key, language);
    else localStorage.removeItem(key);
  } catch {
    // As above.
  }
}

function recall(key: string): Language | undefined {
  try {
    const language = localStorage.getItem(key);
    if (isLanguage(language)) return language;
  } catch {
    // As above.
  }
}

const KEY = 'physiocoach-language';
/**
 * For the next time the app opens: reading the phone's tables takes a moment, and until then no text
 * may be in another language.
 */
export const keep = (language: Language): void => remember(KEY, language);

/** The one in which the app opens: the last one here, or the first of the phone's own that the app has. */
export function firstLanguage(): Language {
  const own = navigator.languages.map((each) => each.slice(0, 2).toLowerCase());
  return recall(KEY) ?? own.find(isLanguage) ?? 'en';
}

const TAPPED = 'physiocoach-language-tapped';
/** What somebody has tapped, until the tables have it: the app may be closed in that very moment. */
export const keepTapped = (language: Language | null): void => remember(TAPPED, language);
export const lastTapped = (): Language | undefined => recall(TAPPED);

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
