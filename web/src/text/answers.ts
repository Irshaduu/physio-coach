/** The answers of the coach, and the page about privacy, in the languages that somebody has asked in. */
import { LANGUAGES, type Language } from './languages';
import type { AskWords, Privacy } from './types';

export type Topic = keyof AskWords['body'] | keyof AskWords['app'] | keyof AskWords['other'];

type Words = { ask: AskWords; privacy: Privacy };
const there = new Map<Language, Words>();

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
function wordsIn(language: Language): Words {
  const words = there.get(language);
  if (!words) throw new Error(`No answers in "${language}"`);
  return words;
}

export const answersOf = (language: Language): AskWords => wordsIn(language).ask;
export const privacyOf = (language: Language): Privacy => wordsIn(language).privacy;
