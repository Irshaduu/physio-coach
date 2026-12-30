import { BODY_PARTS, EXERCISES, type Exercise, SETS } from '../library';
import { texts } from '../text/texts';

/** Malayalam words change at their end. Without these signs വിരൽ is found in വിരലുകൾ. */
const ENDS: Record<string, string> = { ൽ: 'ല', ൾ: 'ള', ൻ: 'ന', ർ: 'ര', ൺ: 'ണ' };

function plain(words: string): string {
  const letters = words.toLowerCase().normalize('NFC');
  return letters
    .replaceAll('അരക്കെട്ട', 'ഇടുപ്പ') // the library has two words for the hips, and each finds both
    .replace(/[ൽൾൻർൺ\u0d4d\u0d02\u200c\u200d]/g, (sign) => ENDS[sign] ?? '');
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
  const more = [feel, feel_ml, ...needs, goodFor(exercise)].join(' ');
  const part = partNames.get(exercise.body_part) ?? '';
  return { exercise, part: plain(part), names: plain(names), more: plain(more) };
});
const everything = all.map(({ part, names, more }) => `${part} ${names} ${more}`).join(' ');

/** Other everyday words, and those from the hospital, with the one that the library uses. */
const SAME = plainPairs({
  abs: 'belly',
  acl: 'knee',
  arthritis: 'stiff',
  bottom: 'buttock',
  bum: 'buttock',
  calves: 'calf',
  carpal: 'wrist',
  core: 'belly',
  dumbbell: 'weight',
  fall: 'balance',
  feet: 'foot',
  groin: 'inner thigh',
  headache: 'neck',
  meniscus: 'knee',
  operation: 'surgery',
  posture: 'upper back',
  rotator: 'shoulder',
  sciatica: 'lower back',
  shin: 'front of your lower leg',
  spine: 'back',
  stomach: 'belly',
  tummy: 'belly',
  walking: 'walk',
  എണീക്കൽ: 'എഴുന്നേൽക്ക',
  എണീക്കുക: 'എഴുന്നേൽക്ക',
  എഴുന്നേൽക്കുക: 'എഴുന്നേൽക്ക',
  കുതികാൽ: 'ഉപ്പൂറ്റി',
  ടവൽ: 'തോർത്ത്',
  നടക്കുക: 'നടക്ക',
  നടത്തം: 'നടക്ക',
  നട്ടെല്ല്: 'പുറം',
  പെരുവിരൽ: 'കാൽവിരൽ',
  ഭിത്തി: 'ചുമര്',
  മടമ്പ്: 'ഉപ്പൂറ്റി',
  മതിൽ: 'ചുമര്',
  മുട്ട്: 'കാൽമുട്ട്',
  മുതുക്: 'പുറം',
  ശ്വാസം: 'ശ്വസന',
  സർജറി: 'ഓപ്പറേഷൻ',
});

function plainPairs(words: Record<string, string>): Map<string, string> {
  return new Map(Object.entries(words).map(([typed, used]) => [plain(typed), plain(used)]));
}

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

/**
 * All words must be there. First come those for the part of the body, then those with a fitting
 * name, then the others: whoever types "knee" has a knee that hurts.
 */
export function find(typed: string): Exercise[] {
  const words = wordsOf(typed);
  if (!words.length) return [];
  const has = (text: string) => words.every((word) => text.includes(word));
  const found = [
    ...all.filter(({ part }) => has(part)),
    ...all.filter(({ names }) => has(names)),
    ...all.filter(({ part, names, more }) => has(`${part} ${names} ${more}`)),
  ];
  return [...new Set(found)].map(({ exercise }) => exercise);
}

/** The parts of the body that somebody looks for: "back" is two of them, and "towel" is none. */
export function partsFor(typed: string): string[] {
  const words = wordsOf(typed);
  if (!words.length) return [];
  return [...partNames].flatMap(([id, names]) => {
    const all = plain(names);
    return words.every((word) => all.includes(word)) ? [id] : [];
  });
}
