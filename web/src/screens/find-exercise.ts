import { BODY_PARTS, EXERCISES, type Exercise, SETS } from '../library';
import { withEnglish } from '../text/answers';
import { aboutOf, type Language, nameOf, noteOf, wordsOf } from '../text/texts';

/** Everything that somebody might type for an exercise. */
type Entry = { exercise: Exercise; part: string; names: string; needs: string; more: string };
type Index = {
  entries: Entry[];
  /** The names of the parts of the body. */
  parts: Map<string, string>;
  /** What to look for in those texts, of all that somebody has typed. */
  read: (typed: string) => string[];
  /** The library, or this search, has the word. */
  knows: (word: string) => boolean;
};
const made = new Map<Language, Index>();

/** For the language of the screens, and always for English: many people know those words, too. */
function indexOf(language: Language): Index {
  const index = made.get(language) ?? makeIndex(withEnglish(language));
  made.set(language, index);
  return index;
}

/** The same letters for all the ways to write a word. */
export const plainIn = (languages: Language[], words: string): string =>
  languages.reduce(
    (all, each) => wordsOf(each).search.plain?.(all) ?? all,
    words.toLowerCase().normalize('NFC'),
  );

/** The words of a sentence, without its commas and question marks. "can't" is one of them. */
export const wordsIn = (sentence: string): string[] =>
  sentence.replace(/['’]/g, '').match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

/** A text in which `needleOf` finds a word. */
export const textOf = (sentence: string): string => ` ${wordsIn(sentence).join(' ')} `;

/**
 * A short word is looked for from its beginning: "ear" is not in "heart". Longer ones may stand anywhere:
 * in Indonesian "jalan" is in "berjalan", and in Malayalam several words are written as one.
 */
export const needleOf = (word: string): string => (/^[a-z]{1,4}$/.test(word) ? ` ${word}` : word);

const allOf = ({ part, names, needs, more }: Entry) => `${part} ${names} ${needs} ${more}`;

/**
 * One letter is wrong, missing, too many, or has changed places with the next one. Never the first letter,
 * and not in short words: "towel" is not "bowel", and "hard" is not "heard".
 */
export function isNear(one: string, other: string): boolean {
  const [short, long] = one.length > other.length ? [other, one] : [one, other];
  if (short.length < 5 || long.length - short.length > 1 || short[0] !== long[0]) return false;
  let at = 1;
  while (at < short.length && short[at] === long[at]) at++;
  if (short.length < long.length) return short.slice(at) === long.slice(at + 1);
  const isTurned = short[at] === long[at + 1] && short[at + 1] === long[at];
  return (
    short.slice(at + 1) === long.slice(at + 1) ||
    (isTurned && short.slice(at + 2) === long.slice(at + 2))
  );
}

function makeIndex(languages: Language[]): Index {
  const search = languages.map((each) => wordsOf(each).search);
  const plain = (words: string) => plainIn(languages, words);
  const inAll = (text: (language: Language) => string) =>
    textOf(plain(languages.map(text).join(' ')));

  const parts = new Map(BODY_PARTS.map((part) => [part.id, inAll((each) => nameOf(part, each))]));
  /** What the sets of an exercise are good for: "Also for tennis elbow". */
  const goodFor = ({ slug }: Exercise, language: Language) =>
    SETS.filter(({ workouts }) => workouts.includes(slug))
      .map((set) => `${nameOf(set, language)} ${noteOf(set, language).split('.')[0]}`)
      .join(' ');
  const needed = ({ needs }: Exercise, language: Language) =>
    needs.map((need) => wordsOf(language).screens.need[need]).join(' ');
  const entries = EXERCISES.map((exercise) => ({
    exercise,
    part: parts.get(exercise.body_part) ?? '',
    names: inAll((each) => `${nameOf(exercise, each)} ${exercise.also}`),
    needs: inAll((each) => needed(exercise, each)),
    more: inAll((each) => `${aboutOf(exercise, each).feel} ${goodFor(exercise, each)}`),
  }));

  const everything = entries.map(allOf).join(' ');
  const same = new Map(
    search.flatMap(({ same }) =>
      Object.entries(same).map(([typed, used]) => [plain(typed), plain(used)] as const),
    ),
  );
  const end = new RegExp(`(.{3,}?)(?:${plain(search.map(({ ends }) => ends).join('|'))})$`);
  /** "Squats" is found where "squat" is. */
  const known = (typed: string) => {
    const one = typed.replace(end, '$1');
    return same.get(typed) ?? same.get(one) ?? one;
  };
  // People look for "knee pain", and ask whole questions. Only what hurts helps to find something, not
  // that it hurts, and not the small words of a sentence.
  const idle = new Set(search.flatMap(({ idle }) => wordsIn(plain(idle))));
  const knows = (word: string) => idle.has(word) || everything.includes(known(word));
  const vocabulary = [
    ...new Set([
      ...wordsIn([...parts.values()].join(' ')),
      ...same.keys(),
      ...idle,
      ...wordsIn(everything),
    ]),
  ];
  /** "Ankel" is not there, but "ankle" is. */
  const meant = (typed: string) =>
    knows(typed) ? typed : (vocabulary.find((word) => isNear(word, typed)) ?? typed);
  const read = (typed: string) => {
    const words = wordsIn(search.reduce((all, { typed }) => typed?.(all) ?? all, plain(typed)))
      .filter((word) => !idle.has(word))
      .map(meant)
      .filter((word) => !idle.has(word))
      .map(known)
      .filter((word) => !idle.has(word))
      .map(needleOf);
    // Nor the smallest ones of a sentence, or "wake me up" would be about the upper back. In Malayalam
    // letters a small one can be a hand.
    const long = words.filter((word) => !/^ [a-z]{1,2}$/.test(word));
    const asked = long.length ? long : words;
    // A word that no exercise has does not count either, as long as another one does.
    const useful = asked.filter((word) => everything.includes(word));
    return useful.length ? useful : asked;
  };
  return { entries, parts, read, knows };
}

/**
 * All words must be there. First come those for the part of the body, then those with a fitting
 * name, then the others: whoever types "knee" has a knee that hurts.
 */
function search(typed: string, language: Language): { words: string[]; exercises: Exercise[] } {
  const { entries, parts, read } = indexOf(language);
  const having = (words: string[]) => {
    if (!words.length) return [];
    const has = (text: string) => words.every((word) => text.includes(word));
    const found = [
      ...entries.filter(({ part }) => has(part)),
      ...entries.filter(({ names }) => has(names)),
      ...entries.filter((entry) => has(allOf(entry))),
    ];
    return [...new Set(found)].map(({ exercise }) => exercise);
  };
  const words = read(typed);
  const exercises = having(words);
  if (exercises.length) return { words, exercises };
  // A whole sentence, "my knee hurts when I climb stairs". The part of the body says most, then a thing
  // that somebody has: "what can I do with a tennis ball".
  const named = words.filter((word) => [...parts.values()].some((part) => part.includes(word)));
  const things = words.filter((word) => entries.some(({ needs }) => needs.includes(word)));
  const most = named.length ? named : things;
  return { words: most, exercises: having(most) };
}

export const knows = (word: string, language: Language): boolean => indexOf(language).knows(word);

export const find = (typed: string, language: Language): Exercise[] =>
  search(typed, language).exercises;

/** When somebody looks for nothing but a part of the body: "back" is two of them, and "towel" none. */
export function partsFor(typed: string, language: Language): string[] {
  const { words } = search(typed, language);
  if (!words.length) return [];
  return [...indexOf(language).parts].flatMap(([id, names]) =>
    words.every((word) => names.includes(word)) ? [id] : [],
  );
}

/** Every part of the body that somebody names, whatever else they say. */
export function partsNamed(typed: string, language: Language): string[] {
  const { parts, read } = indexOf(language);
  const words = read(typed).filter((word) =>
    [...parts.values()].some((names) => names.includes(word)),
  );
  const having = (has: (names: string) => boolean) =>
    [...parts].flatMap(([id, names]) => (has(names) ? [id] : []));
  const together = having(
    (names) => words.length > 0 && words.every((word) => names.includes(word)),
  );
  return together.length ? together : having((names) => words.some((word) => names.includes(word)));
}
