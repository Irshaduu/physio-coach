/** What the coach says, and when. The words are in src/text/<language>/coach.ts. */
import { coach as english } from '../text/en/coach.ts';
import type { CoachWords, LineName, Moment } from '../text/types';

export type { Moment } from '../text/types';

/** One sentence, whatever the language: "hold", or the third kind word for halfway, "half 2". */
export type Phrase = LineName | `${Moment} ${number}`;

const STEP = 7; // no pack can be divided by it, so every line has its turn

/**
 * The line for the `use`-th time that this moment comes in a session, from 0. The next session goes
 * on further down the pack, so nobody hears the same line twice in one session, or first every day.
 */
export const lineFor = (moment: Moment, session: number, use: number): Phrase =>
  `${moment} ${(STEP * session + use) % english.packs[moment].length}`;

export function phraseText(phrase: Phrase, { lines, packs }: CoachWords): string {
  const [name, nth] = phrase.split(' ');
  return nth ? (packs[name as Moment][Number(nth)] ?? '') : lines[name as LineName];
}

/** Every sentence that is not an exercise and has no number in it. */
export const PHRASES: Phrase[] = [
  ...(Object.keys(english.lines) as LineName[]),
  ...(Object.keys(english.packs) as Moment[]).flatMap((moment) =>
    english.packs[moment].map((_, nth): Phrase => `${moment} ${nth}`),
  ),
];

/** The seconds of a hold that are spoken. Each of them has to fit into its second. */
export const COUNTED = [
  ...Array.from({ length: 20 }, (_, index) => index + 1),
  ...[30, 40, 50, 60, 70, 80, 90, 100, 110, 120],
];

/** "Seven", or nothing for a second that is not spoken. */
export const countText = (n: number, { counts }: CoachWords): string =>
  counts.split(', ')[COUNTED.indexOf(n)] ?? '';

/** The most times that somebody can choose, see LIMITS. */
export const MOST_TIMES = 50;

/** Beyond this the coach says only "Next exercise". */
export const MOST_EXERCISES = 20;
export const exerciseText = (n: number, { exercise, lines }: CoachWords): string =>
  n > MOST_EXERCISES ? lines.next : exercise(n);

const upTo = (most: number) => Array.from({ length: most }, (_, index) => index + 1);

/** Every text that is not an exercise, for scripts/make-voice.py and for loading. */
export const sentences = (coach: CoachWords): string[] => [
  ...PHRASES.map((phrase) => phraseText(phrase, coach)),
  ...upTo(MOST_EXERCISES).map((n) => exerciseText(n, coach)),
  ...upTo(MOST_TIMES).map((n) => coach.time(n)),
];
export const counts = (coach: CoachWords): string[] => COUNTED.map((n) => countText(n, coach));
