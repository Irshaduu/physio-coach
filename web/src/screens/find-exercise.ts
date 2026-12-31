import { BODY_PARTS, EXERCISES, type Exercise, SETS } from '../library';
import { aboutOf, type Language, nameOf, noteOf, wordsOf } from '../text/texts';

/** Everything that somebody might type for an exercise. */
type Entry = { exercise: Exercise; part: string; names: string; more: string };
type Index = {
  entries: Entry[];
  /** The names of the parts of the body. */
  parts: Map<string, string>;
  /** The words to look for, of all that somebody has typed. */
  read: (typed: string) => string[];
};
const made = new Map<Language, Index>();

/** For the language of the screens, and always for English: many people know those words, too. */
function indexOf(language: Language): Index {
  const index = made.get(language) ?? makeIndex([...new Set<Language>(['en', language])]);
  made.set(language, index);
  return index;
}

function makeIndex(languages: Language[]): Index {
  const search = languages.map((each) => wordsOf(each).search);
  const plain = (words: string) =>
    search.reduce((all, { plain }) => plain?.(all) ?? all, words.toLowerCase().normalize('NFC'));
  const inAll = (text: (language: Language) => string) => plain(languages.map(text).join(' '));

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
    more: inAll((each) =>
      [aboutOf(exercise, each).feel, needed(exercise, each), goodFor(exercise, each)].join(' '),
    ),
  }));

  const everything = entries.map(({ part, names, more }) => `${part} ${names} ${more}`).join(' ');
  const same = new Map(
    search.flatMap(({ same }) =>
      Object.entries(same).map(([typed, used]) => [plain(typed), plain(used)] as const),
    ),
  );
  const end = new RegExp(`(.{3,})(?:${search.map(({ ends }) => ends).join('|')})$`);
  /** "Squats" is found where "squat" is. */
  const known = (typed: string) => {
    const one = typed.replace(end, '$1');
    return same.get(typed) ?? same.get(one) ?? one;
  };
  // People look for "knee pain". Only what hurts helps to find something, not that it hurts.
  const idle = new Set(search.flatMap(({ idle }) => plain(idle).split(' ')));
  const read = (typed: string) => {
    const words = search
      .reduce((all, { typed }) => typed?.(all) ?? all, plain(typed))
      .split(/\s+/)
      .filter(Boolean)
      .map(known);
    // A word that no exercise has does not count either, as long as another one does.
    const useful = words.filter((word) => everything.includes(word) && !idle.has(word));
    return useful.length ? useful : words;
  };
  return { entries, parts, read };
}

/**
 * All words must be there. First come those for the part of the body, then those with a fitting
 * name, then the others: whoever types "knee" has a knee that hurts.
 */
export function find(typed: string, language: Language): Exercise[] {
  const { entries, read } = indexOf(language);
  const words = read(typed);
  if (!words.length) return [];
  const has = (text: string) => words.every((word) => text.includes(word));
  const found = [
    ...entries.filter(({ part }) => has(part)),
    ...entries.filter(({ names }) => has(names)),
    ...entries.filter(({ part, names, more }) => has(`${part} ${names} ${more}`)),
  ];
  return [...new Set(found)].map(({ exercise }) => exercise);
}

/** The parts of the body that somebody looks for: "back" is two of them, and "towel" is none. */
export function partsFor(typed: string, language: Language): string[] {
  const { parts, read } = indexOf(language);
  const words = read(typed);
  if (!words.length) return [];
  return [...parts].flatMap(([id, names]) =>
    words.every((word) => names.includes(word)) ? [id] : [],
  );
}
