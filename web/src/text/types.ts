/** What each language has: a folder beside this file. English says which texts there are. */
import type { ask } from './en/ask';
import type { coach } from './en/coach';
import type { screens } from './en/screens';

/** Every text on the screens. */
export type Texts = typeof screens;

export type LineName = keyof typeof coach.lines;
/** When the coach says one of several kind words. */
export type Moment = keyof typeof coach.packs;

/** All that the coach says besides the exercises. What each part is for stands in en/coach.ts. */
export type CoachWords = {
  voice: string;
  lines: Record<LineName, string>;
  packs: Record<Moment, string[]>;
  counts: string;
  time: (n: number) => string;
  exercise: (n: number) => string;
};

/** With `ai`, people can choose there whether an AI may answer them. */
export type Privacy = { parts: [name: string, words: string, has?: 'ai'][] };

type Answer = { question: string; answer: string; more?: string; words: string };
type Answers<Group> = Record<keyof Group, Answer>;
/** What people can ask the coach: about their body, and about the app. What it is for stands in en/ask.ts. */
export type AskWords = {
  page: Record<keyof typeof ask.page, string>;
  ai: Record<Exclude<keyof typeof ask.ai, 'counted'>, string> & Pick<typeof ask.ai, 'counted'>;
  short: Record<keyof typeof ask.short, string>;
  body: Answers<typeof ask.body>;
  app: Answers<typeof ask.app>;
  other: Answers<typeof ask.other>;
};

/** For looking for an exercise. */
export type SearchWords = {
  /** Other everyday words, and those from the hospital, with the one that the library uses. */
  same: Record<string, string>;
  /** That it hurts, "exercise", and the small words of a sentence: those of them that the library has, too. */
  idle: string;
  /** What a word may have at its end that is not in the library: "squats". Several with a | between them. */
  ends: string;
  /** Where words change: the same letters for all the ways to write one. */
  plain?: (text: string) => string;
  /** Takes away words that help to find nothing, where they change or are written in one with others. */
  typed?: (text: string) => string;
};

export type ExerciseWords = {
  name: string;
  /** Short, because the coach says it. */
  description: string;
  steps: string[];
  feel: string;
  careful: string;
};

/** The ready-made exercises, by their slugs. English has them in shared/library. */
export type LibraryWords = {
  body_parts: Record<string, string>;
  sets: Record<string, { name: string; note: string }>;
  exercises: Record<string, ExerciseWords>;
};

export type LanguageFile = {
  screens: Texts;
  coach: CoachWords;
  search: SearchWords;
  library: LibraryWords;
};
