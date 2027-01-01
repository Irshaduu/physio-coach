import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { staticAddress, useList, useWantsAi } from '../db';
import { type BodyPart, EXERCISES, partPath } from '../library';
import { type Language, nameOf, useText } from '../text';
import { answersOf, type Topic } from '../text/answers';
import { Button, ButtonLink } from '../ui/button';
import { Icon } from '../ui/icon';
import { Picture } from '../ui/stage';
import { Words } from '../ui/words';
import { answerTo, type Reply, SERIOUS } from './answers';
import { hasAi, type Said } from './ask-ai';
import { Cards } from './exercise-cards';
import { Answer, Warns, Way } from './questions';

/** To these the AI says only a kind word. What counts is our text, which was checked: it stands below. */
const CHECKED: Topic[] = ['pain', 'first', 'better'];
/** Whose text stands in this answer. */
export const textIn = ({ topics: [topic], say }: Reply): Topic[] =>
  topic && (!say || CHECKED.includes(topic)) ? [topic] : [];

type ExchangeProps = {
  said: Said;
  language: Language;
  /** Whose text stands further up in the same talk already. */
  seen: Topic[];
  onAsk: (topic: Topic) => void;
  /** What somebody says to the AI hearing it. */
  onAllow: (isOk: boolean) => void;
  /** It is no danger. */
  onHarmless: () => void;
};

/** One question in a bubble, and what Jessie says to it. */
export function Exchange({ said, language, seen, onAsk, onAllow, onHarmless }: ExchangeProps) {
  const { words, reply } = said;
  return (
    <>
      <p className="ml-8 justify-self-end rounded-field rounded-br-sm bg-raised px-4 py-2 leading-snug wrap-anywhere outline outline-line -outline-offset-1">
        <Words>{words}</Words>
      </p>
      {reply === 'thinks' ? (
        <Thinks />
      ) : reply === 'asks' ? (
        <First language={language} onAllow={onAllow} />
      ) : reply.say ? (
        <FromAi reply={reply} language={language} seen={seen} />
      ) : (
        <Ready {...{ words, reply, language, onAsk, onHarmless }} />
      )}
    </>
  );
}

/** Three points that come and go, for the two or three seconds that she needs. */
function Thinks() {
  return (
    <p aria-hidden="true" className="flex h-7 items-center gap-1.5">
      {['', '[animation-delay:.2s]', '[animation-delay:.4s]'].map((later) => (
        <span key={later} className={`size-2 animate-think rounded-full bg-soft ${later}`} />
      ))}
    </p>
  );
}

/** Once, before the first question leaves the phone. */
function First({ language, onAllow }: { language: Language; onAllow: (isOk: boolean) => void }) {
  const { ai } = answersOf(language);
  return (
    <div className="grid grid-cols-1 gap-2.5">
      <Answer>{ai.first}</Answer>
      <Button onClick={() => onAllow(true)}>{ai.yes}</Button>
      <Button look="text" onClick={() => onAllow(false)}>
        {ai.no}
      </Button>
    </div>
  );
}

type FromAiProps = { reply: Reply; language: Language; seen: Topic[] };

/** Her own words, and below them what belongs to them. */
function FromAi({ reply, language, seen }: FromAiProps) {
  const [topic] = reply.topics;
  const [checked] = textIn(reply);
  return (
    <>
      <p lang={reply.language} className="tall:text-lg tall:leading-normal">
        <Words>{reply.say ?? ''}</Words>
      </p>
      {checked && !seen.includes(checked) && (
        <div className="grid grid-cols-1 gap-1 rounded-field bg-raised px-4 py-3 leading-snug outline outline-line -outline-offset-1">
          <Answer>{answerTo(checked, language).answer}</Answer>
        </div>
      )}
      {topic && !checked && <Way topic={topic} answer="" />}
      <Found reply={reply} language={language} />
    </>
  );
}

type ReadyProps = Pick<ExchangeProps, 'language' | 'onAsk' | 'onHarmless'> & {
  words: string;
  reply: Reply;
};

/** The best ready answer, all of it below its question. A second one that fits is one tap away. */
function Ready({ words, reply, language, onAsk, onHarmless }: ReadyProps) {
  const text = useText();
  const wantsAi = useWantsAi();
  const { page, ai } = answersOf(language);
  const [topic, other] = reply.topics;
  const isFound = reply.parts.length + reply.exercises.length > 0;
  const [unknown = '', advice = ''] = page.none.split('\n');
  const title = topic ? answerTo(topic, language).question : isFound ? page.found : unknown;
  const isAlarm = !!topic && SERIOUS.includes(topic);
  const isSure = reply.say !== undefined; // the AI has looked at it, too
  return (
    <>
      {reply.why && (
        <p className="text-sm text-soft">
          <Words>{ai[reply.why]}</Words>
        </p>
      )}
      {(isAlarm || title !== words) && (
        <h2 className="flex min-w-0 items-center gap-2 text-lg leading-snug wrap-anywhere max-[22rem]:text-base">
          {topic && <Warns topic={topic} />}
          <Words>{title}</Words>
        </h2>
      )}
      {topic && <OneAnswer topic={topic} language={language} />}
      {topic && isFound && <p className="font-medium">{page.found}</p>}
      <Found reply={reply} language={language} />
      {!topic && !isFound && (
        <>
          <p>{advice}</p>
          <ButtonLink look="second" to="/new">
            {text.welcome_own}
          </ButtonLink>
        </>
      )}
      {other && <More onClick={() => onAsk(other)}>{answerTo(other, language).question}</More>}
      {isAlarm && !isSure && hasAi() && wantsAi !== false && (
        <More onClick={onHarmless}>{ai.other}</More>
      )}
    </>
  );
}

/** The parts of the body and the exercises that go with an answer. */
function Found({ reply, language }: { reply: Reply; language: Language }) {
  const mine = new Set(useList()?.map(({ workout }) => workout.id));
  return (
    <>
      {reply.parts.map((part) => (
        <Part key={part.id} part={part} language={language} />
      ))}
      {reply.exercises.length > 0 && <Cards row exercises={reply.exercises} mine={mine} />}
    </>
  );
}

const More = ({ onClick, children }: { onClick: () => void; children: string }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex min-h-12 items-center gap-1.5 justify-self-start text-left font-medium text-green"
  >
    <Words>{children}</Words>
    <Icon name="next" size={20} />
  </button>
);

/** What a screen reader says as soon as an answer is there. */
export function inWords(reply: Reply, language: Language): string {
  const { page } = answersOf(language);
  const texts = textIn(reply).map((topic) => answerTo(topic, language));
  const found = [...reply.parts, ...reply.exercises].map((each) => nameOf(each, language));
  const all = [
    ...[reply.say, ...texts.flatMap(({ question, answer }) => [question, answer])],
    found.length ? `${page.found} ${found.join(', ')}` : '',
  ];
  return all.filter(Boolean).join(' ') || page.none.replace('\n', ' ');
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
