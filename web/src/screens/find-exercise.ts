import { BODY_PARTS, EXERCISES, type Exercise } from '../library';
import { texts } from '../text/texts';

const partNames = new Map(BODY_PARTS.map(({ id, name, name_ml }) => [id, `${name} ${name_ml}`]));

/** Everything that somebody might type for it, in both languages. */
const known = EXERCISES.map((exercise) => {
  const needs = exercise.needs.map((need) => `${texts.en.need[need]} ${texts.ml.need[need]}`);
  const names = [exercise.name, exercise.name_ml, exercise.also].join(' ');
  const more = [partNames.get(exercise.body_part), exercise.feel, exercise.feel_ml, ...needs];
  return { exercise, names: plain(names), more: plain(more.join(' ')) };
});

function plain(words: string): string {
  return words.toLowerCase().normalize('NFC');
}

/** All words must be there. Those with a fitting name come first. */
export function find(typed: string): Exercise[] {
  const words = plain(typed).split(/\s+/).filter(Boolean);
  const has = (text: string) => words.every((word) => text.includes(word));
  const byName = known.filter(({ names }) => has(names));
  const others = known.filter(({ names, more }) => !has(names) && has(`${names} ${more}`));
  return [...byName, ...others].map(({ exercise }) => exercise);
}
