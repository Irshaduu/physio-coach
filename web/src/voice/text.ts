import { READY } from '../db';
import type { Item, Line } from '../engine';
import { type Language, nameOf, workoutDescription } from '../text';
import { countText, exerciseText, timeText } from './lines';

export type Words = { language: Language; items: Item[] };

const WORDS_A_SECOND = 2.5;

/** How many milliseconds it takes to read this. */
export function timeFor(text: string): number {
  return (text.trim().split(/\s+/).length / WORDS_A_SECOND) * 1000;
}

/** What one sentence says. Empty when there is nothing to say. */
export function textOf(line: Line, { language, items }: Words): string {
  if (line.say === 'phrase') return line.phrase[language];
  if (line.say === 'exercise') return exerciseText(line.n, language);
  if (line.say === 'time') return timeText(line.n, language);
  if (line.say === 'count') return countText(line.n, language);
  if (line.say === 'nothing') return '';
  const ready = READY.find((workout) => workout.id === line.workout_id);
  if (ready) return (line.say === 'name' ? nameOf : workoutDescription)(ready, language);
  return items.find((item) => item.workout_id === line.workout_id)?.[line.say] ?? '';
}
