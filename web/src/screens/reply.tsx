import { useState } from 'react';
import { Link } from 'react-router';
import { staticAddress, useList } from '../db';
import { type BodyPart, EXERCISES, partPath } from '../library';
import { type Language, nameOf, useLanguage, useText } from '../text';
import { answersOf, type Topic } from '../text/answers';
import { ButtonLink, SmallLink } from '../ui/button';
import { Icon } from '../ui/icon';
import { Picture } from '../ui/stage';
import { Words } from '../ui/words';
import { answerTo, replyTo, SERIOUS } from './answers';
import { Cards, SAMPLE } from './exercise-cards';

// The questions and the answers on the page. Which language it is they hear only from there: by themselves
// they could know of a new one before its answers have come.

/** Where an answer leads. */
const WAYS = {
  which: ['/exercises', 'welcome_choose'],
  begin: ['/exercises', 'welcome_choose'],
  change: ['/plan', 'my_plan'],
  own: ['/new', 'welcome_own'],
  safe: ['/save', 'title_account'],
  password: ['/sign-in', 'title_sign_in'],
  settings: ['/me', 'tab_me'],
  home_screen: ['/me', 'tab_me'],
  private: ['/privacy', 'privacy'],
} as const;

/** What people ask most. Also below an answer: she does not understand everything. */
export function Questions({ language }: { language: Language }) {
  const text = useText();
  const { page, body, app } = answersOf(language);
  return (
    <div className="grid grid-cols-1 gap-7 min-[75rem]:grid-cols-2 min-[75rem]:items-start min-[75rem]:gap-5">
      {(
        [
          [page.body, body],
          [text.the_app, app],
        ] as const
      ).map(([name, topics]) => (
        <section key={name}>
          <h2 className="mb-3">{name}</h2>
          <div className="grid grid-cols-1 gap-2">
            {(Object.keys(topics) as Topic[]).map((topic) => (
              <Question key={topic} topic={topic} language={language} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

type QuestionProps = { topic: Topic; language: Language; isOpen?: boolean };

function Question({ topic, language, isOpen }: QuestionProps) {
  const { question, answer } = answerTo(topic, language);
  const [first = '', ...list] = answer.split('\n'); // what to do in each case, one below the other
  return (
    <details open={isOpen} className="surface group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-card px-5 py-2.5 leading-snug font-medium">
        {SERIOUS.includes(topic) && (
          <span className="flex-none text-coral">
            <Icon name={topic === 'despair' ? 'heart' : 'care'} size={20} />
          </span>
        )}
        <span className="min-w-0 flex-1 wrap-anywhere">
          <Words>{question}</Words>
        </span>
        <span className="flex-none text-soft group-open:rotate-180">
          <Icon name="down" size={20} />
        </span>
      </summary>
      <div
        className={`flex flex-col items-start gap-1.5 px-5 pb-4 wrap-anywhere ${SERIOUS.includes(topic) ? '' : 'text-soft'}`}
      >
        <p className="w-full">
          <Words>{first}</Words>
        </p>
        {list.length > 0 && (
          <ul className="grid list-disc gap-1.5 pl-5">
            {list.map((each) => (
              <li key={each}>
                <Words>{each}</Words>
              </li>
            ))}
          </ul>
        )}
        <Way topic={topic} answer={answer} />
      </div>
    </details>
  );
}

function Way({ topic, answer }: { topic: Topic; answer: string }) {
  const text = useText();
  const hasPlan = !!useList()?.length;
  const [number] = (topic === 'despair' && answer.match(/\d{3,}/)) || [];
  if (number) return <SmallLink to={`tel:${number}`}>{number}</SmallLink>;
  if (!(topic in WAYS) || (topic === 'change' && !hasPlan)) return null;
  const [to, name] = WAYS[topic as keyof typeof WAYS];
  return (
    <SmallLink to={to} className="text-green">
      <Words>{text[name]}</Words>
    </SmallLink>
  );
}

export function Reply({ words, language }: { words: string; language: Language }) {
  const text = useText();
  const { page } = answersOf(language);
  const { topics, parts, exercises } = replyTo(words, language);
  const mine = new Set(useList()?.map(({ workout }) => workout.id));
  const [allOf, setAllOf] = useState('');
  const all = allOf === words;
  const found = [...parts, ...exercises.slice(0, SAMPLE.pocket)];
  const isNothing = !topics.length && !found.length;
  const isSerious = topics.some((topic) => SERIOUS.includes(topic)); // then nothing else counts
  /** For who does not see that something has come. */
  const said = [
    ...topics.flatMap((topic) => {
      const { question, answer } = answerTo(topic, language);
      return [question, answer];
    }),
    ...(found.length ? [page.found, found.map((each) => nameOf(each, language)).join(', ')] : []),
    ...(isNothing ? [page.none] : []),
  ];
  return (
    <>
      <p role="status" className="sr-only">
        {said.join(' ')}
      </p>
      {topics.length > 0 && (
        <div className="grid grid-cols-1 gap-2">
          {topics.map((topic) => (
            <Question key={topic} topic={topic} language={language} isOpen />
          ))}
        </div>
      )}
      {found.length > 0 && (
        <section className="grid grid-cols-1 gap-3">
          <p className="font-medium">{page.found}</p>
          {parts.length > 0 && (
            <ul className="grid grid-cols-1 gap-2.5 broad:grid-cols-2">
              {parts.map((part) => (
                <Part key={part.id} part={part} />
              ))}
            </ul>
          )}
          {exercises.length > 0 && <Cards exercises={exercises} mine={mine} sample={!all} />}
          {!all && exercises.length > SAMPLE.pocket && (
            <button
              type="button"
              onClick={() => setAllOf(words)}
              className={`min-h-12 justify-self-start rounded-full px-3 font-medium text-green ${exercises.length > SAMPLE.desk ? '' : 'desk:hidden'}`}
            >
              {text.see_all(exercises.length)}
            </button>
          )}
        </section>
      )}
      {isNothing && (
        <div className="grid grid-cols-1 gap-4 desk:max-w-md">
          <p className="text-soft">{page.none}</p>
          <ButtonLink look="second" to="/new">
            {text.welcome_own}
          </ButtonLink>
        </div>
      )}
      {!isSerious && (
        <>
          <p className="px-1 text-sm leading-snug text-soft">{text.about_safety}</p>
          <Questions language={language} />
        </>
      )}
    </>
  );
}

/** The page of a part of the body has its ready sets. */
function Part({ part }: { part: BodyPart }) {
  const text = useText();
  const name = nameOf(part, useLanguage());
  return (
    <li>
      <Link
        to={`/exercises?part=${part.id}`}
        className="surface flex items-center gap-3.5 p-2.5 pr-4"
      >
        <Picture
          name={name}
          photo={staticAddress(partPath(part.id))}
          drawn
          className="w-26 flex-none rounded-field max-[22rem]:w-20"
        />
        <span className="min-w-0 flex-1">
          <strong className="block text-lg leading-snug font-medium wrap-anywhere">{name}</strong>{' '}
          <span className="mt-0.5 block text-sm leading-snug text-soft">
            {text.exercises_count(EXERCISES.filter((each) => each.body_part === part.id).length)}
          </span>
        </span>
        <span className="text-soft">
          <Icon name="next" size={20} />
        </span>
      </Link>
    </li>
  );
}
