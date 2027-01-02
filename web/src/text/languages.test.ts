/** What every language needs. For a new one these tests say what is missing. */
import { describe, expect, it } from 'vitest';
import page from '../../index.html?raw';
import { LIMITS } from '../db';
import { BODY_PARTS, EXERCISES, SETS } from '../library';
import { COUNTED, counts, MOST_TIMES, PHRASES, phraseText, sentences } from '../voice/lines';
import { groupsOf } from './answers';
import { words as english } from './en';
import { ALL, LANGUAGES, type Language } from './languages';
import { COACH, NAMES } from './names';

/**
 * Short words that people say in English when they speak their own language. Somebody who grew up with
 * it has chosen each of them, so none may come by itself. Explanations, warnings and what the coach
 * says are always in the language of the person.
 */
const IN_ENGLISH: Partial<Record<Language, string[]>> = {
  ml: [
    ...['Home', 'Progress', 'Profile', 'Privacy', 'Pause', 'Skip', 'Stop', 'OK', 'Back', 'Undo'],
    ...['Sign in', 'Sign out', 'Username', 'Password', 'Average', 'History', 'Update now'],
    ...['Theme', 'Dark', 'Light', 'Auto', 'Jessie here'],
    ...['Install app', 'Add to iPhone', 'Add to iPad'],
  ],
  id: ['Jessie here'],
};

/** What no line may say: to go on in spite of pain or tiredness, or that something heals. */
const NEVER: Record<Language, RegExp> = {
  en: /pain|hurt|burn|discomfort|push|quit|give up|keep going|don't stop|strong|form|control|perfect|exactly|heal|recover|energy|knee/i,
  ml: /വേദന|നിർത്തരുത്|വിടരുത്|വിട്ടുകൊടുക്ക|സുഖമാക|(?<!ബുദ്ധി)മുട്ട/,
  id: /nyeri|sakit|perih|jangan berhenti|menyerah|teruskan|paksa|kuat|sempurna|tepat|sembuh|pulih|energi|tenaga|lutut/i,
};

type Texts = [key: string, text: string][];
/** Every text with its key, also those in lists, and those that are made with numbers. */
function all(text: unknown, key = ''): Texts {
  if (typeof text === 'string') return [[key, text]];
  if (typeof text === 'function') return [[key, text(2, 2, 2, 2, 2)]];
  return Object.entries(text as object).flatMap(([name, each]) => all(each, `${key} ${name}`));
}
const twice = (texts: string[]) => texts.filter((each, index) => texts.indexOf(each) !== index);
const isText = (text: unknown) =>
  typeof text === 'string' && text.length > 0 && text === text.trim();
const hasOwnLetters = (text: string) => /(?!\p{Script=Latin})\p{L}/u.test(text);

describe.each(ALL)('the language %s', async (language) => {
  const { screens, coach, library } = await LANGUAGES[language].load();
  const { ask: answers, privacy } = await LANGUAGES[language].ask();
  const first = await LANGUAGES.en.ask(); // the others say the same
  const said = PHRASES.map((phrase) => phraseText(phrase, coach));

  it('has a text for everything on the screens, in its own words', () => {
    const usual = new Map(all(english.screens));
    const mine = all(screens);
    expect(mine.map(([key]) => key).sort()).toEqual([...usual.keys()].sort());
    expect(mine.filter(([, text]) => !isText(text))).toEqual([]);
    if (language === 'en') return;
    const known = [...NAMES, ...(IN_ENGLISH[language] ?? []), 'OK', 'Demo'];
    const foreign = mine.filter(([key, text]) => {
      if (known.includes(text) || !/\p{L}/u.test(text)) return false;
      return (
        text === usual.get(key) || hasOwnLetters(LANGUAGES[language].name) !== hasOwnLetters(text)
      );
    });
    expect(foreign).toEqual([]);
  });

  it('writes every name as English does', () => {
    const usual = [...all(english.screens), ...all(first.privacy, 'p'), ...all(first.ask.ai, 'a')];
    const mine = new Map([...all(screens), ...all(privacy, 'p'), ...all(answers.ai, 'a')]);
    const without = usual.filter(([key, text]) =>
      NAMES.some((name) => text.includes(name) && !mine.get(key)?.includes(name)),
    );
    expect(without).toEqual([]);
    expect(screens.jessie_here).toBe(english.screens.jessie_here); // people know her by it
  });

  it('has different words for things that stand side by side', () => {
    const t = screens;
    for (const together of [
      [t.tab_home, t.tab_exercises, t.tab_progress, t.tab_me],
      [t.stop, t.pause, t.continue, t.skip, t.go_back, t.back],
      [t.hold, t.keep_moving, t.slowly, t.relax, t.rest, t.other_side, t.get_ready],
      [t.reps, t.hold_seconds, t.move_seconds, t.rest_seconds],
      [t.start, t.continue],
      [t.up, t.down, t.take_out, t.delete, t.change, t.add],
      [t.take_photo, t.choose_photo, t.remove_photo],
      [t.add_to_plan, t.in_plan, t.take_off],
      [t.look_dark, t.look_light, t.look_auto],
    ]) {
      expect(twice(together), together.join(', ')).toEqual([]);
    }
    for (const away of [t.remove_photo, t.take_off, t.take_out, t.delete]) {
      expect(away).not.toContain(t.change);
    }
  });

  it('answers the same questions, in its own words', () => {
    for (const group of ['body', 'app', 'other'] as const) {
      expect(Object.keys(answers[group])).toEqual(Object.keys(first.ask[group])); // also in this order
    }
    const texts = groupsOf(answers).flatMap((group) => Object.values(group));
    const wrong = texts.filter(({ question, answer, more = answer, words }) => {
      const isOwn = [question, answer, more].every(
        (text) => hasOwnLetters(LANGUAGES[language].name) === hasOwnLetters(text),
      );
      const isWhole = [answer, more].every((text) => /[.!?]$/.test(text));
      return !isOwn || !isWhole || ![question, answer, more, words].every(isText);
    });
    expect(wrong).toEqual([]);
    expect(texts.filter(({ words }) => twice(words.split(' ')).length)).toEqual([]);
    const said = [
      ...[...Object.values(answers.page), ...Object.values(answers.short)],
      ...all(answers.ai).map(([, text]) => text),
      ...texts.flatMap(({ question, answer, more = answer }) => [question, answer, more]),
    ];
    expect(said.filter((text) => !isText(text))).toEqual([]);
    if (language === 'en') return;
    const english = new Set(all(first.ask).map(([, text]) => text));
    expect(said.filter((text) => english.has(text))).toEqual([]);
  });

  it('gives short answers: most people do not like to read, and nobody in the middle of an exercise', () => {
    const LONGEST = { whole: 320, first: 175, button: 18 }; // in Malayalam the signs of a letter do not count
    const lengthOf = (text: string) => text.replace(/\p{M}/gu, '').length;
    const texts = groupsOf(answers).flatMap((group) => Object.values(group));
    const long = texts.filter(
      ({ answer, more }) =>
        lengthOf(answer + (more ?? '')) > LONGEST.whole ||
        (more && lengthOf(answer) > LONGEST.first),
    );
    expect(long.map(({ question }) => question)).toEqual([]);
    expect(Object.values(answers.short).filter((text) => lengthOf(text) > LONGEST.button)).toEqual(
      [],
    );
    // About the body nothing waits behind a button, except where the numbers can be changed.
    const later = (group: object) =>
      Object.entries(group).flatMap(([topic, answer]) => ('more' in answer ? [topic] : []));
    expect(later(answers.body)).toEqual(['often']);
    expect([later(answers.body), later(answers.app)]).toEqual([
      later(first.ask.body),
      later(first.ask.app),
    ]);
  });

  it('says about privacy the same things', () => {
    expect(privacy.parts).toHaveLength(first.privacy.parts.length);
    // People tell Jessie about their body. So this stays, however short the page becomes.
    const aboutJessie = privacy.parts.find(([, , has]) => has === 'ai')?.[1];
    expect(aboutJessie).toMatch(/AI (service|സർവീസ്)|Layanan AI/);
    expect(aboutJessie).toContain('30');
    expect(all(privacy).filter(([, text]) => !isText(text))).toEqual([]);
  });

  it('has every ready-made exercise, with all its steps and its warning', () => {
    const { exercises } = library;
    expect(Object.keys(exercises).sort()).toEqual(EXERCISES.map(({ slug }) => slug).sort());
    const wrong = EXERCISES.filter(({ slug, steps }) => {
      const words = exercises[slug];
      if (!words) return true;
      const texts = [words.name, words.description, words.feel, words.careful, ...words.steps];
      return !texts.every(isText) || words.steps.length !== steps.length;
    });
    expect(wrong.map(({ slug }) => slug)).toEqual([]);
    const long = Object.entries(exercises).filter(
      ([, { name, description }]) =>
        name.length > LIMITS.name || description.length > LIMITS.description,
    );
    expect(long.map(([slug]) => slug)).toEqual([]);
    expect(twice(Object.values(exercises).map(({ name }) => name))).toEqual([]);
  });

  it('has the parts of the body, and the sets with their notes', () => {
    expect(Object.keys(library.body_parts).sort()).toEqual(BODY_PARTS.map(({ id }) => id).sort());
    expect(Object.keys(library.sets).sort()).toEqual(SETS.map(({ id }) => id).sort());
    const texts = [library.body_parts, library.sets].flatMap((each) =>
      Object.values<string | { name: string; note: string }>(each).flatMap((words) =>
        typeof words === 'string' ? [words] : [words.name, words.note],
      ),
    );
    expect(texts.filter((text) => !isText(text))).toEqual([]);
    expect(twice(Object.values(library.body_parts))).toEqual([]);
  });

  it('has every sentence of the coach: whole ones, and no two the same', () => {
    const count = ({ packs }: typeof coach) => Object.values(packs).map((pack) => pack.length);
    expect(Object.keys(coach.lines).sort()).toEqual(Object.keys(english.coach.lines).sort());
    expect(count(coach)).toEqual(count(english.coach));
    expect(said.filter((text) => !isText(text) || !/[.!?]$/.test(text))).toEqual([]);
    expect(twice(said)).toEqual([]);
  });

  it('can count, and name every time and every exercise', () => {
    expect(coach.counts.split(', ')).toHaveLength(COUNTED.length);
    expect(twice(counts(coach))).toEqual([]);
    const times = Array.from({ length: MOST_TIMES }, (_, index) => coach.time(index + 1));
    expect(twice(times)).toEqual([]);
    expect(sentences(coach).filter((text) => !isText(text))).toEqual([]);
  });

  it('never tells anybody to go on in spite of pain, and never promises that something heals', () => {
    const kind = Object.values(coach.packs).flat();
    expect(kind.filter((text) => NEVER[language].test(text))).toEqual([]);
  });

  it('tells people whose browser is too old for the app, before there is any app', () => {
    expect(page).toMatch(new RegExp(`lang="${language}"`));
  });

  it('has the name of the coach in two sentences only: another name needs only these sounds', () => {
    const name = (COACH as Partial<Record<Language, string>>)[language] ?? COACH.en;
    const named = PHRASES.filter((phrase) => phraseText(phrase, coach).includes(name));
    expect(named).toEqual(['introduction', 'start 3']);
  });
});

it('asks every browser not to translate the app: it could not change its own words any more', () => {
  expect(page).toMatch(/<html [^>]*translate="no"/);
  expect(page).toContain('<meta name="google" content="notranslate" />');
});

it('Malayalam joins the numbers as people say them', async () => {
  const { coach } = await LANGUAGES.ml.load();
  const said = (...times: number[]) => times.map(coach.time).join(' ');
  expect(said(1, 2, 3, 10, 20)).toBe('ഒന്നാമത്തേത്. രണ്ടാമത്തേത്. മൂന്നാമത്തേത്. പത്താമത്തേത്. ഇരുപതാമത്തേത്.');
  expect(said(21, 22, 23, 24, 25)).toBe(
    'ഇരുപത്തൊന്നാമത്തേത്. ഇരുപത്തിരണ്ടാമത്തേത്. ഇരുപത്തിമൂന്നാമത്തേത്. ഇരുപത്തിനാലാമത്തേത്. ഇരുപത്തഞ്ചാമത്തേത്.',
  );
  expect(said(36, 37, 48, 49, 50)).toBe(
    'മുപ്പത്താറാമത്തേത്. മുപ്പത്തേഴാമത്തേത്. നാൽപ്പത്തെട്ടാമത്തേത്. നാൽപ്പത്തൊമ്പതാമത്തേത്. അമ്പതാമത്തേത്.',
  );
});
