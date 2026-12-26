import { BODY_PARTS, EXERCISES, type Exercise, SETS } from '../library';
import { texts } from '../text/texts';

const partNames = new Map(BODY_PARTS.map(({ id, name, name_ml }) => [id, `${name} ${name_ml}`]));

/** What the sets of an exercise are good for: "Also for tennis elbow". */
function goodFor({ slug }: Exercise): string {
  const sets = SETS.filter(({ workouts }) => workouts.includes(slug));
  return sets
    .flatMap(({ name, name_ml, note, note_ml }) => [name, name_ml, ...firstLines(note, note_ml)])
    .join(' ');
}

const firstLines = (...notes: string[]) => notes.map((note) => note.split('.')[0]);

/** Everything that somebody might type for it, in both languages. */
const known = EXERCISES.map((exercise) => {
  const needs = exercise.needs.map((need) => `${texts.en.need[need]} ${texts.ml.need[need]}`);
  const names = [exercise.name, exercise.name_ml, exercise.also].join(' ');
  const { feel, feel_ml } = exercise;
  const more = [partNames.get(exercise.body_part), feel, feel_ml, ...needs, goodFor(exercise)];
  return { exercise, names: plain(names), more: plain(more.join(' ')) };
});
const everything = known.map(({ names, more }) => `${names} ${more}`).join(' ');

function plain(words: string): string {
  return words.toLowerCase().normalize('NFC');
}

/** People look for "knee pain". Only what hurts helps to find something, not that it hurts. */
const HURTS = /^(pains?|painful|sore|hurts?|aches?|aching|exercises?|വ്യായാമം|വ്യായാമങ്ങൾ)$/;

function wordsOf(typed: string): string[] {
  const parts = plain(typed)
    .replace(/വേദന\S*/g, ' ') // written as one word with what hurts
    .split(/\s+/)
    .filter(Boolean);
  const words = parts.map((part) => part.replace(/(ട്ട|ത്ത|പ്പ|ക്ക)ു$/, '$1്'));
  // A word that no exercise has does not count either, as long as another one does.
  const useful = words.filter((word) => everything.includes(word) && !HURTS.test(word));
  return useful.length ? useful : words;
}

/** All words must be there. Those with a fitting name come first. */
export function find(typed: string): Exercise[] {
  const words = wordsOf(typed);
  const has = (text: string) => words.length > 0 && words.every((word) => text.includes(word));
  const byName = known.filter(({ names }) => has(names));
  const others = known.filter(({ names, more }) => !has(names) && has(`${names} ${more}`));
  return [...byName, ...others].map(({ exercise }) => exercise);
}
