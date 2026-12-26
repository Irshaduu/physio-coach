import { READY } from '../db';
import type { Item, Line } from '../engine';
import { type Language, workoutDescription, workoutName } from '../text';
import { lines } from './lines';

export type Words = { language: Language; items: Item[]; person: string };

const WORDS_A_SECOND = 2.5;

/** How many milliseconds it takes to say or to read this. */
export function timeFor(text: string, speed = 1): number {
  return (text.trim().split(/\s+/).length / WORDS_A_SECOND / speed) * 1000;
}

/** What one piece says. Empty when there is nothing to say, such as the name of a nameless user. */
export function textOf(line: Line, { language, items, person }: Words): string {
  if (line.say === 'phrase') return lines[line.id][language];
  if (line.say === 'number') return String(line.n);
  if (line.say === 'person') return person;
  const ready = READY.find((workout) => workout.id === line.workout_id);
  if (ready) return (line.say === 'name' ? workoutName : workoutDescription)(ready, language);
  return items.find((item) => item.workout_id === line.workout_id)?.[line.say] ?? '';
}

/** All pieces as one text, to show and for the phone's own voice: "Rep 3", "Next up: Wrist curl". */
export function wholeText(say: Line[], words: Words): string {
  let whole = '';
  for (const line of say) {
    const text = textOf(line, words);
    if (!text) continue;
    const goesOn = !whole || line.say === 'number' || /[.!?:]$/.test(whole);
    whole += (goesOn ? (whole ? ' ' : '') : '. ') + text;
  }
  return whole;
}
