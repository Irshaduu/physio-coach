import { useList } from '../db';
import { type Language, useText } from '../text';
import { answersOf, type Topic } from '../text/answers';
import { SmallLink } from '../ui/button';
import { Icon } from '../ui/icon';
import { Words } from '../ui/words';
import { answerTo, SERIOUS } from './answers';

// Which language it is these hear only from the page: by themselves they could know of a new one before
// its answers have come.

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

/** Everything that people ask, to look through. */
export function Questions({ language }: { language: Language }) {
  const text = useText();
  const { page, body, app } = answersOf(language);
  return (
    <div className="grid grid-cols-1 gap-7 desk:grid-cols-2 desk:items-start desk:gap-5">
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

function Question({ topic, language }: { topic: Topic; language: Language }) {
  const { question, answer, more } = answerTo(topic, language);
  return (
    <details className="surface group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-card px-5 py-2.5 leading-snug font-medium">
        <Warns topic={topic} />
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
        <Answer>{more ? `${answer} ${more}` : answer}</Answer>
        <Way topic={topic} answer={answer} />
      </div>
    </details>
  );
}

/** A sign before what cannot wait. */
export function Warns({ topic }: { topic: Topic }) {
  if (!SERIOUS.includes(topic)) return null;
  return (
    <span className="flex-none text-coral">
      <Icon name={topic === 'despair' ? 'heart' : 'care'} size={20} />
    </span>
  );
}

/** What to do in each case stands one below the other. */
export function Answer({ children }: { children: string }) {
  const [first = '', ...list] = children.split('\n');
  return (
    <>
      <p className="w-full">
        <Words>{first}</Words>
      </p>
      {list.length > 0 && (
        <ul className="grid list-disc gap-1.5 pl-[1.2em]">
          {list.map((each) => (
            <li key={each}>
              <Words>{each}</Words>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function Way({ topic, answer }: { topic: Topic; answer: string }) {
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
