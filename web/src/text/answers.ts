/** The answers of the coach in the languages that somebody has asked in. */
import { LANGUAGES, type Language } from './languages';
import type { AskWords } from './types';

export type Topic = keyof AskWords['body'] | keyof AskWords['app'] | keyof AskWords['other'];

const there = new Map<Language, AskWords>();

/** Many people know the English words, too, so those are always looked at as well. */
export const withEnglish = (language: Language): Language[] => [
  ...new Set<Language>(['en', language]),
];

export const hasAnswers = (language: Language): boolean =>
  withEnglish(language).every((each) => there.has(each));

/** False: they did not come. The service worker keeps them, so that happens only on a first visit. */
export async function fetchAnswers(language: Language): Promise<boolean> {
  const missing = withEnglish(language).filter((each) => !there.has(each));
  try {
    await Promise.all(missing.map(async (each) => there.set(each, await LANGUAGES[each].ask())));
    return true;
  } catch {
    return false;
  }
}

/** All of what can be asked. */
export const groupsOf = ({ body, app, other }: AskWords) => [body, app, other];

/** Only after `fetchAnswers`. */
export function answersOf(language: Language): AskWords {
  const words = there.get(language);
  if (!words) throw new Error(`No answers in "${language}"`);
  return words;
}
