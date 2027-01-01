/** Lets the AI answer as Jessie. What it may know goes along, and never who somebody is. */
import type { Answer, Question } from '../api/types';
import { askJessie, type ListEntry, type PastSession } from '../db';
import { BODY_PARTS, EXERCISES } from '../library';
import { days, streak, summary } from '../progress';
import { type Language, nameOf } from '../text';
import { answersOf, groupsOf, type Topic } from '../text/answers';
import { before } from '../text/dates';
import { isAlarm, type Reply } from './answers';

/** One question, typed or tapped, and what she says. */
export type Said = {
  key: number;
  words: string;
  /** "I meant something else": what the app takes for a danger is none. The AI looks at it, too. */
  isHarmless?: true;
  /** `asks`: first she says what happens with a question. `thinks`: it is on its way. */
  reply: Reply | 'asks' | 'thinks';
};

/** Whether the server has an AI: vite.config.ts writes that into the page. */
export const hasAi = (): boolean => document.documentElement.dataset.ai === 'on';

/** The server takes no more. */
export const MOST = { words: 500, before: 6, plan: 30 };

export type Myself = {
  language: Language;
  list: ListEntry[];
  sessions: PastSession[];
  goal: 1 | 2 | 3;
  today: string;
};

/** What the app knows about the person's exercises and sessions, as she may hear it. */
export function aboutMe({ language, list, sessions, goal, today }: Myself) {
  const all = days(sessions).filter(({ date }) => date <= today);
  const last = all.at(-1);
  const since = (first: number, end = 0) =>
    all.filter(({ date }) => date >= before(today, first - 1) && date <= before(today, end));
  const [week, weekBefore, month] = [since(7), since(14, 7), since(30)].map(summary);
  const lately = new Set(since(14).flatMap((day) => day.sessions.map(({ id }) => id)));
  const items = sessions.filter(({ id }) => lately.has(id)).flatMap(({ items = [] }) => items);
  const plan = list.slice(0, MOST.plan).map(({ workout, photo: _, ...numbers }) => {
    const mine = items.filter(({ workout_id }) => workout_id === workout.id);
    return {
      name: nameOf(workout, language),
      ...numbers,
      done: mine.reduce((sum, { done_reps }) => sum + done_reps, 0),
      wanted: mine.reduce((sum, { target_reps }) => sum + target_reps, 0),
    };
  });
  const counted = last &&
    week &&
    weekBefore &&
    month && {
      daily_goal: goal,
      sessions_today: last.date === today ? last.parts : 0,
      days_since_last: Math.round(day(today) - day(last.date)),
      days_in_a_row: streak(
        all.map(({ date }) => date),
        today,
      ),
      week_days: week.active,
      week_average: week.average,
      week_before_days: weekBefore.active,
      week_before_average: weekBefore.average,
      month_days: month.active,
      month_average: month.average,
      all_days: all.length,
    };
  return { language, plan, counted: counted ?? null };
}

const day = (date: string) => Date.parse(date) / 86_400_000;

const DANGER_WAITS = 4000;

/**
 * Shows her answer. Without one the ready one stands, and says why. When the app itself sees a danger in
 * the words, nobody waits long: the ready answer is there until the AI has looked at it, too.
 */
export async function askAi(
  words: string,
  talk: Said[],
  me: Myself,
  ready: Reply,
  show: (reply: Reply) => void,
): Promise<void> {
  const question: Question = {
    ...aboutMe(me),
    words: words.slice(0, MOST.words),
    before: talk
      .flatMap(({ words, reply }) =>
        typeof reply === 'string'
          ? []
          : [{ words: words.slice(0, MOST.words), answer: asSaid(reply) }],
      )
      .slice(-MOST.before),
  };
  const isDanger = isAlarm(ready);
  const soon = isDanger ? setTimeout(show, DANGER_WAITS, ready) : undefined;
  const answer = await askJessie(question);
  clearTimeout(soon);
  if (answer.ok) return show(read(answer.data, me.language));
  const why = { no_internet: 'offline', too_many: 'enough' } as const;
  show(isDanger ? ready : { ...ready, why: why[answer.code as keyof typeof why] ?? 'resting' });
}

/** As the server speaks of an answer. */
function asSaid(reply: Reply): Answer {
  const { topics, parts, exercises, say = '', language = '' } = reply;
  const [topic = 'none'] = topics;
  return {
    alarm: isAlarm(reply) ? (topic as Answer['alarm']) : 'none',
    topic: isAlarm(reply) ? 'none' : (topic as Answer['topic']),
    part: parts[0]?.id ?? 'none',
    exercises: exercises.slice(0, 3).map(({ slug }) => slug),
    language,
    say,
  };
}

function read(answer: Answer, language: Language): Reply {
  const { alarm, topic, part, exercises } = answer;
  const known = (name: string) => groupsOf(answersOf(language)).some((group) => name in group);
  // With a danger she says nothing herself: the app has a text for it that was checked.
  if (alarm !== 'none') return { topics: [alarm], parts: [], exercises: [], say: '' };
  return {
    topics: known(topic) ? [topic as Topic] : [],
    parts: BODY_PARTS.filter(({ id }) => id === part),
    exercises: exercises.flatMap((slug) => EXERCISES.find((each) => each.slug === slug) ?? []),
    say: answer.say,
    language: answer.language,
  };
}
