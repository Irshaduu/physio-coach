import type { Item, Line } from '../engine';
import { descriptionOf, type Language, nameOf, wordsOf } from '../text/texts';
import { countText, exerciseText, phraseText } from './lines';

export type Words = { language: Language; items: Item[] };

const WORDS_A_SECOND = 2.5;

/** How many milliseconds it takes to read this. */
export function timeFor(text: string): number {
  return (text.trim().split(/\s+/).length / WORDS_A_SECOND) * 1000;
}

/** What one sentence says. Empty when there is nothing to say. */
export function textOf(line: Line, { language, items }: Words): string {
  const { coach } = wordsOf(language);
  if (line.say === 'phrase') return phraseText(line.phrase, coach);
  if (line.say === 'exercise') return exerciseText(line.n, coach);
  if (line.say === 'time') return coach.time(line.n);
  if (line.say === 'count') return countText(line.n, coach);
  if (line.say === 'nothing') return '';
  const id = line.workout_id;
  const { name = '', description = '' } = items.find(({ workout_id }) => workout_id === id) ?? {};
  return line.say === 'name'
    ? nameOf({ id, name }, language)
    : descriptionOf({ id, description }, language);
}
