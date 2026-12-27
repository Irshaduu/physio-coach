import { BODY_PARTS, EXERCISES, type Exercise, SETS } from '../library';
import { texts } from '../text/texts';

/** Malayalam words change at their end. Without these signs വിരൽ is found in വിരലുകൾ. */
const ENDS: Record<string, string> = { ൽ: 'ല', ൾ: 'ള', ൻ: 'ന', ർ: 'ര', ൺ: 'ണ' };

function plain(words: string): string {
  const letters = words.toLowerCase().normalize('NFC');
  return letters.replace(/[ൽൾൻർൺ\u0d4d\u0d02\u200c\u200d]/g, (sign) => ENDS[sign] ?? '');
}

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
const all = EXERCISES.map((exercise) => {
  const needs = exercise.needs.map((need) => `${texts.en.need[need]} ${texts.ml.need[need]}`);
  const names = [exercise.name, exercise.name_ml, exercise.also].join(' ');
  const { feel, feel_ml } = exercise;
  const more = [partNames.get(exercise.body_part), feel, feel_ml, ...needs, goodFor(exercise)];
  return { exercise, names: plain(names), more: plain(more.join(' ')) };
});
const everything = all.map(({ names, more }) => `${names} ${more}`).join(' ');

/** Other everyday words, and those from the hospital, with the one that the library uses. */
const SAME = new Map(
  [
    ...['abs belly', 'core belly', 'stomach belly', 'tummy belly', 'bottom buttock', 'bum buttock'],
    ...['groin inner thigh', 'shin front of your lower leg', 'spine back', 'posture upper back'],
    ...['sciatica lower back', 'headache neck', 'rotator shoulder', 'carpal wrist', 'acl knee'],
    ...['meniscus knee', 'operation surgery', 'arthritis stiff', 'dumbbell weight'],
    ...['walking walk', 'fall balance', 'feet foot', 'calves calf'],
    ...['ഭിത്തി ചുമര്', 'മതിൽ ചുമര്', 'ടവൽ തോർത്ത്', 'മടമ്പ് ഉപ്പൂറ്റി', 'കുതികാൽ ഉപ്പൂറ്റി'],
    ...['മുട്ട് കാൽമുട്ട്', 'മുതുക് പുറം', 'നട്ടെല്ല് പുറം', 'അരക്കെട്ട് ഇടുപ്പ്', 'പെരുവിരൽ കാൽവിരൽ', 'സർജറി ഓപ്പറേഷൻ'],
    ...['ശ്വാസം ശ്വസന', 'എഴുന്നേൽക്കുക എണീക്ക', 'എണീക്കുക എണീക്ക', 'നടത്തം നടക്ക', 'നടക്കുക നടക്ക'],
  ].map((pair) => plain(pair).split(/ (.*)/s) as [string, string]),
);

/** "Squats" is found where "squat" is. And തോളു is what stays of തോളുവേദന; only നടു ends so by itself. */
function known(typed: string): string {
  const one = typed.replace(/(.{3,})[sു]$/, '$1');
  return SAME.get(typed) ?? SAME.get(one) ?? one;
}

/** People look for "knee pain". Only what hurts helps to find something, not that it hurts. */
const HURTS = new Set(
  plain('pain painful sore hurt ache aching exercise വ്യായാമം വ്യായാമങ്ങൾ').split(' '),
);

function wordsOf(typed: string): string[] {
  const words = plain(typed)
    .replace(/വേദന\S*/g, ' ') // written as one word with what hurts
    .split(/\s+/)
    .filter(Boolean)
    .map(known);
  // A word that no exercise has does not count either, as long as another one does.
  const useful = words.filter((word) => everything.includes(word) && !HURTS.has(word));
  return useful.length ? useful : words;
}

/** All words must be there. Those with a fitting name come first. */
export function find(typed: string): Exercise[] {
  const words = wordsOf(typed);
  const has = (text: string) => words.length > 0 && words.every((word) => text.includes(word));
  const byName = all.filter(({ names }) => has(names));
  const others = all.filter(({ names, more }) => !has(names) && has(`${names} ${more}`));
  return [...byName, ...others].map(({ exercise }) => exercise);
}
