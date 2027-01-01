import { BODY_PARTS, type BodyPart, type Exercise } from '../library';
import { answersOf, groupsOf, type Topic, withEnglish } from '../text/answers';
import { type Language, wordsOf } from '../text/texts';
import {
  find,
  isNear,
  knows,
  needleOf,
  partsFor,
  partsNamed,
  plainIn,
  textOf,
} from './find-exercise';

/** What the coach answers to something that somebody has typed. */
export type Reply = {
  topics: Topic[];
  /** The page of a part of the body has its ready sets, so this is better than a list of exercises. */
  parts: BodyPart[];
  /** Those that fit what else somebody has said. */
  exercises: Exercise[];
  /** The words of the AI, empty with a danger that it has seen. Not there: a ready answer. */
  say?: string;
  /** Hers, such as "ml": she answers as somebody writes, whatever language the screens have. */
  language?: string;
  /** Why it is only a ready one. */
  why?: 'offline' | 'enough' | 'resting';
};

/** With these nobody should exercise: they are answered first, and alone. */
export const SERIOUS: Topic[] = ['despair', 'urgent', 'doctor'];
export const isAlarm = ({ topics }: Reply) => topics.some((topic) => SERIOUS.includes(topic));
const MOST = 2; // answers at once, or nobody reads them

export function answerTo(topic: Topic, language: Language) {
  const { body, app, other } = answersOf(language);
  const answer = { ...body, ...app, ...other }[topic];
  if (topic !== 'first') return answer;
  return { ...answer, answer: `${wordsOf(language).screens.ask_first} ${answer.answer}` };
}

/** All of `needs` lead to the topic when they come together. Of each one word is enough. */
type Need = { words: string[]; isNot: boolean };
type Rule = { topic: Topic; isOwn: boolean; needs: Need[] };
type Rules = { all: Rule[]; words: string[] };
const made = new Map<Language, Rules>();

function rulesOf(language: Language): Rules {
  const languages = withEnglish(language);
  const needOf = (need: string): Need => ({
    words: need
      .replace('!', '')
      .split('|')
      .map((word) => lookFor(plainIn(languages, word))),
    isNot: need.startsWith('!'),
  });
  const read = (): Rules => {
    const all = languages.flatMap((each) =>
      groupsOf(answersOf(each)).flatMap((group) =>
        Object.entries(group).flatMap(([topic, { words }]) =>
          words.split(' ').map((rule) => ({
            topic: topic as Topic,
            isOwn: each === language,
            needs: rule.split('+').map(needOf),
          })),
        ),
      ),
    );
    const words = all.flatMap(({ needs }) => needs.flatMap(({ words }) => words));
    return { all, words: words.map((word) => word.trim()).filter((word) => word.length > 3) };
  };
  const rules = made.get(language) ?? read();
  made.set(language, rules);
  return rules;
}

/** With a point at its end it has to be the whole word, and with a _ two words side by side. */
function lookFor(need: string): string {
  const words = need.replaceAll('_', ' ');
  return words.endsWith('.') ? ` ${words.slice(0, -1)} ` : needleOf(words);
}

/** First of all come those who should ask a doctor before they begin, then what fits best. */
const CAREFUL: Topic[] = [...SERIOUS, 'first'];

/** The questions that fit, the best one first. */
export function topicsFor(typed: string, language: Language): Topic[] {
  const sentence = textOf(plainIn(withEnglish(language), typed));
  const rules = rulesOf(language);
  const isThere = (word: string) => sentence.includes(word);
  /** With one wrong letter: "pasword". A short one would raise a false alarm now and then. */
  const strange = sentence
    .trim()
    .split(' ')
    .filter((word) => !rules.words.some((each) => word.startsWith(each)) && !knows(word, language));
  const isMeant = (need: string) =>
    strange.some((word) => [0, 1].some((more) => isNear(word.slice(0, need.length + more), need)));
  const pointsWith = (has: (word: string, topic: Topic) => boolean, isExact: boolean) => {
    const points = new Map<Topic, number>();
    for (const { topic, isOwn, needs } of rules.all) {
      if (!isOwn && !isExact) continue; // "pulsa" is no mistake for "pulse"
      const fits = needs.every(({ words, isNot }) =>
        isNot ? !words.some(isThere) : words.some((word) => has(word, topic)),
      );
      if (fits) points.set(topic, (points.get(topic) ?? 0) + needs.length);
    }
    return points;
  };
  const exact = pointsWith(isThere, true);
  const near = pointsWith((word, topic) => {
    const isLong = !SERIOUS.includes(topic) || word.length > 5;
    return isThere(word) || (isLong && isMeant(word));
  }, false);
  const careful = CAREFUL.filter((topic) => exact.has(topic) || near.has(topic));
  if (careful[0] && careful[0] !== 'first') return [careful[0]];
  const best = [...(exact.size ? exact : near)].sort(([, one], [, other]) => other - one);
  return [...new Set([...careful, ...best.map(([topic]) => topic)])].slice(0, MOST);
}

export function replyTo(typed: string, language: Language): Reply {
  const topics = topicsFor(typed, language);
  const alone = { topics, parts: [], exercises: [] };
  if (isAlarm(alone)) return alone;
  const named = partsNamed(typed, language);
  const isOnlyThat = partsFor(typed, language).length > 0;
  return {
    topics,
    parts: BODY_PARTS.filter(({ id }) => named.includes(id)),
    exercises: isOnlyThat ? [] : find(typed, language),
  };
}
