import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { staticAddress, useList } from '../db';
import { type BodyPart, EXERCISES, partPath } from '../library';
import { type Language, nameOf, useText } from '../text';
import { answersOf, type Topic } from '../text/answers';
import { ButtonLink, RoundButton } from '../ui/button';
import { FIELD } from '../ui/field';
import { Icon, type IconName } from '../ui/icon';
import { Picture } from '../ui/stage';
import { Words } from '../ui/words';
import { answerTo, type Reply, replyTo } from './answers';
import { Cards } from './exercise-cards';
import { Answer, Warns, Way } from './questions';

/** What people need most, before they have a plan and after. */
const FIRST = {
  new: ['pain', 'which', 'begin', 'sound'],
  plan: ['pain', 'often', 'change', 'sound'],
} as const;
const SIGNS: Record<(typeof FIRST)['new' | 'plan'][number], IconName> = {
  pain: 'heart',
  which: 'exercises',
  begin: 'play',
  often: 'repeat',
  change: 'edit',
  sound: 'sound',
};

/** Its keyboard lies over half of the card. */
const isTouch = () => window.matchMedia?.('(pointer: coarse)').matches ?? false;

type TalkProps = {
  language: Language;
  reply: Reply | null;
  onReply: (reply: Reply | null) => void;
};

/**
 * What stands in Jessie's card: a greeting with four short choices, or one answer. Never both, so there
 * is little to read at any time. The field below stays where it is.
 */
export function Talk({ language, reply, onReply }: TalkProps) {
  const { page } = answersOf(language);
  const text = useText();
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Not the button that closes, as an iPhone would. But nobody is taken out of the field.
    const types = document.activeElement instanceof HTMLInputElement;
    if (isTouch() && !types) top.current?.focus();
  }, []);
  const show = (next: Reply | null) => {
    onReply(next);
    top.current?.focus(); // the button that had the focus is gone then
    if (top.current) top.current.scrollTop = 0;
  };
  const answer = (topic: Topic) => show({ topics: [topic], parts: [], exercises: [] });
  return (
    <>
      <div
        ref={top}
        tabIndex={-1}
        data-reply={reply ? '' : undefined}
        className="fades -mx-(--pad) -mt-1.5 grid min-h-0 auto-rows-max grid-cols-1 content-start gap-2.5 overflow-y-auto px-(--pad) pt-1.5 outline-none"
      >
        {reply ? (
          <Found reply={reply} language={language} onAsk={answer} onBack={() => show(null)} />
        ) : (
          <Greeting language={language} onAsk={answer} />
        )}
      </div>
      <Field language={language} onAsk={(words) => show(replyTo(words, language))} />
      {!reply && (
        <div className="-my-2 flex flex-wrap items-center justify-between gap-x-3">
          <p className="flex-[1_1_11rem] text-sm leading-snug text-soft">{page.note}</p>
          <Link
            to="/ask"
            className="-mx-2 flex min-h-12 items-center rounded-full px-2 font-medium text-green"
          >
            {text.all_questions}
          </Link>
        </div>
      )}
    </>
  );
}

type AsksProps = { language: Language; onAsk: (topic: Topic) => void };

function Greeting({ language, onAsk }: AsksProps) {
  const text = useText();
  const { page, short } = answersOf(language);
  const topics = FIRST[useList()?.length ? 'plan' : 'new'];
  return (
    <>
      <div className="min-h-12 pr-14">
        <h2 className="tall:text-2xl">{text.jessie_hello}</h2>
        <p className="text-soft">{page.help}</p>
      </div>
      <ul className="mt-1 grid auto-rows-fr grid-cols-1 gap-2 min-[22rem]:grid-cols-2">
        {topics.map((topic) => (
          <li key={topic}>
            <button
              type="button"
              onClick={() => onAsk(topic)}
              className="flex h-full min-h-14 w-full items-center gap-2 rounded-field bg-raised px-3 py-2 text-left leading-snug font-medium outline outline-line -outline-offset-1 transition-transform duration-200 ease-out active:scale-[.975]"
            >
              <span className={`flex-none ${topic === 'pain' ? 'text-coral' : 'text-green'}`}>
                <Icon name={SIGNS[topic]} size={20} />
              </span>
              <Words>{short[topic]}</Words>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Field({ language, onAsk }: { language: Language; onAsk: (words: string) => void }) {
  const { page } = answersOf(language);
  const [typed, setTyped] = useState('');
  const field = useRef<HTMLInputElement>(null);
  /** With a real keyboard the next question can follow at once. */
  const beReady = useCallback(() => {
    if (!isTouch()) field.current?.focus();
  }, []);
  useEffect(beReady, [beReady]);
  useEffect(() => aboveKeyboard(field.current?.closest('dialog')), []);
  const send = (event: FormEvent) => {
    event.preventDefault();
    const words = typed.trim();
    if (!words) return field.current?.focus();
    setTyped('');
    onAsk(words);
    beReady();
  };
  return (
    <form onSubmit={send} className="flex items-center gap-2.5">
      <input
        ref={field}
        aria-label={page.question}
        value={typed}
        placeholder={page.question}
        enterKeyHint="send"
        autoComplete="off"
        onChange={(event) => setTyped(event.target.value)}
        className={`${FIELD} min-w-0 rounded-full! px-5`}
      />
      <button
        type="submit"
        aria-label={page.ask}
        className="grid size-13 flex-none place-items-center rounded-full bg-go text-on-go transition-transform duration-200 ease-out active:scale-90"
      >
        <Icon name="send" />
      </button>
    </form>
  );
}

/** The keyboard of a phone moves nothing out of its way: the card stands on top of it. */
function aboveKeyboard(card?: HTMLElement | null) {
  const view = window.visualViewport;
  if (!view || !card) return;
  const measure = () => {
    const below = Math.round(window.innerHeight - view.offsetTop - view.height);
    const isThere = below > 80; // less is only a bar of the browser
    card.toggleAttribute('data-typing', isThere);
    card.style.setProperty('--covered', `${isThere ? below : 0}px`);
  };
  const when = ['resize', 'scroll'] as const;
  for (const what of when) view.addEventListener(what, measure);
  return () => {
    for (const what of when) view.removeEventListener(what, measure);
  };
}

type FoundProps = AsksProps & { reply: Reply; onBack: () => void };

/** The best answer, all of it below its question. A second one that fits is one tap away. */
function Found({ reply, language, onAsk, onBack }: FoundProps) {
  const text = useText();
  const { page } = answersOf(language);
  const [topic, other] = reply.topics;
  const mine = new Set(useList()?.map(({ workout }) => workout.id));
  const found = [...reply.parts, ...reply.exercises];
  const [unknown = '', advice = ''] = page.none.split('\n');
  const first = topic && answerTo(topic, language);
  const title = first ? first.question : found.length ? page.found : unknown;
  const words = first ? first.answer : found.map((each) => nameOf(each, language)).join(', ');
  return (
    <>
      <div className="flex gap-3 pr-14">
        <RoundButton icon="back" name={text.back} onClick={onBack} />
        <h2 className="flex min-h-12 min-w-0 items-center gap-2 text-lg leading-snug wrap-anywhere max-[22rem]:text-base">
          {topic && <Warns topic={topic} />}
          <Words>{title}</Words>
        </h2>
      </div>
      {topic && <OneAnswer key={topic} topic={topic} language={language} />}
      {topic && found.length > 0 && <p className="font-medium">{page.found}</p>}
      {reply.parts.map((part) => (
        <Part key={part.id} part={part} language={language} />
      ))}
      {reply.exercises.length > 0 && <Cards row exercises={reply.exercises} mine={mine} />}
      {!topic && !found.length && (
        <>
          <p>{advice}</p>
          <ButtonLink look="second" to="/new">
            {text.welcome_own}
          </ButtonLink>
        </>
      )}
      {other && (
        <button
          type="button"
          onClick={() => onAsk(other)}
          className="flex min-h-12 items-center gap-1.5 justify-self-start text-left font-medium text-green"
        >
          <Words>{answerTo(other, language).question}</Words>
          <Icon name="next" size={20} />
        </button>
      )}
      {/* For who does not see that something has come. */}
      <p role="status" className="sr-only">
        <Words>{`${title} ${words || advice}`}</Words>
      </p>
    </>
  );
}

function OneAnswer({ topic, language }: { topic: Topic; language: Language }) {
  const { page } = answersOf(language);
  const { answer, more } = answerTo(topic, language);
  const [isLong, setIsLong] = useState(false);
  return (
    <>
      <div className="grid grid-cols-1 gap-1.5 tall:text-lg tall:leading-normal">
        <Answer>{isLong ? `${answer} ${more}` : answer}</Answer>
      </div>
      <Row>
        <Way topic={topic} answer={answer} />
        {more && !isLong && (
          <button
            type="button"
            onClick={() => setIsLong(true)}
            className="-ml-1 flex min-h-12 items-center gap-1 rounded-full px-1 font-medium text-green"
          >
            {page.more}
            <Icon name="down" size={20} />
          </button>
        )}
      </Row>
    </>
  );
}

const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-x-4 empty:hidden">{children}</div>
);

/** The page of a part of the body has its ready sets. */
function Part({ part, language }: { part: BodyPart; language: Language }) {
  const text = useText();
  const name = nameOf(part, language);
  return (
    <Link
      to={`/exercises?part=${part.id}`}
      className="flex items-center gap-3.5 rounded-field bg-raised p-2 pr-4 outline outline-line -outline-offset-1"
    >
      <Picture
        name={name}
        photo={staticAddress(partPath(part.id))}
        drawn
        className="w-20 flex-none rounded-small"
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
  );
}
