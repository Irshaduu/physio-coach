import { words as en } from './en';
import type { AskWords, LanguageFile, Privacy } from './types';

type Entry = {
  /** In its own letters, so that people find it whatever the app speaks now. */
  name: string;
  /** For dates. */
  locale: string;
  load: () => Promise<LanguageFile>;
  /** The answers of the coach and the page about privacy: a file of its own also in English, for the few. */
  ask: () => Promise<{ ask: AskWords; privacy: Privacy }>;
};

/**
 * The languages of the app. One more is a folder like ml/, a file in scripts/voice/, and a line here; the
 * tests say what is missing. The key is the code of the language, as phones and the server know it.
 *
 * English comes with the app, and stands in wherever something is missing. The words of the others are
 * files of their own: nobody waits for a language that they do not speak. The service worker keeps all of
 * them, so changing the language works without internet.
 */
export const LANGUAGES = {
  en: {
    name: 'English',
    locale: 'en-GB',
    load: async () => en,
    ask: () => import('./en/ask'),
  },
  ml: {
    name: 'മലയാളം',
    locale: 'ml-IN',
    load: async () => (await import('./ml')).words,
    ask: () => import('./ml/ask'),
  },
  id: {
    name: 'Indonesia',
    locale: 'id-ID',
    load: async () => (await import('./id')).words,
    ask: () => import('./id/ask'),
  },
} satisfies Record<string, Entry>;

export type Language = keyof typeof LANGUAGES;

export const ALL = Object.keys(LANGUAGES) as Language[];

/** The server only keeps the code. It may come from a newer version of the app on another phone. */
export const isLanguage = (code: string | null | undefined): code is Language =>
  !!code && Object.hasOwn(LANGUAGES, code);
