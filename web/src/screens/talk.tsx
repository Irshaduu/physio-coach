import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { saveWantsAi, useList, useMe, useSessions, useWantsAi } from '../db';
import { type Language, useText } from '../text';
import { answersOf, type Topic } from '../text/answers';
import { RoundButton } from '../ui/button';
import { FIELD } from '../ui/field';
import { Icon, type IconName } from '../ui/icon';
import { useToday } from '../ui/use-today';
import { Words } from '../ui/words';
import { answerTo, isAlarm, replyTo } from './answers';
import { askAi, hasAi, MOST, type Said } from './ask-ai';
import { Exchange, inWords } from './said';
import { changeTalk, half, useTalk } from './talk-kept';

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

/**
 * What stands in Jessie's card: a greeting with four short choices, or the talk. Never both, so there is
 * little to read at any time. The field below stays where it is.
 */
export function Talk({ language }: { language: Language }) {
  const { page, ai } = answersOf(language);
  const text = useText();
  const talk = useTalk();
  const kept = useWantsAi();
  const [choice, setChoice] = useState<boolean>(); // a moment before the table has it
  const wantsAi = choice ?? kept;
  const me = { language, ...useMyself() };
  const top = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLDivElement>(null);
  const newest = talk.at(-1);
  const isBusy = newest?.reply === 'thinks';
  // As long as the card is open. The field goes while she asks for the OK, and the keyboard with it.
  useEffect(() => aboveKeyboard(top.current?.closest('dialog')), []);
  useEffect(() => {
    // Not the button that closes, as an iPhone would. But nobody is taken out of the field.
    const types = document.activeElement instanceof HTMLInputElement;
    if (isTouch() && !types) top.current?.focus();
  }, []);
  // The newest question stands at the top, and its answer can be read from the beginning.
  useEffect(() => {
    if (top.current) top.current.scrollTop = newest ? (last.current?.offsetTop ?? 0) - 6 : 0;
  }, [newest]);

  const put = (said: Said) => {
    changeTalk((talk) => [...talk.filter(({ key }) => key !== said.key), said]);
    top.current?.focus(); // the button that had the focus is gone then
  };
  /**
   * The AI hears it only after an OK. From then on it says whether there is a danger, because it
   * understands a joke, and a baby that "fell" asleep. Until then the app goes by its own words.
   */
  const ask = (said: Said, isOk = wantsAi) => {
    const ready = replyTo(said.words, language);
    if (isOk === false || !hasAi()) return put({ ...said, reply: ready });
    if (!isOk) return put({ ...said, reply: isAlarm(ready) && !said.isHarmless ? ready : 'asks' });
    put({ ...said, reply: 'thinks' });
    const before = talk.filter(({ key }) => key !== said.key);
    void askAi(said.words, before, me, ready, (reply) =>
      changeTalk((talk) => talk.map((each) => (each.key === said.key ? { ...said, reply } : each))),
    );
  };
  const next = (words: string): Said => ({ key: Date.now(), words, reply: 'thinks' });
  /** Before the OK a choice has its ready answer at once. After it she answers everything herself. */
  const tap = (topic: Topic) => {
    const said = next(answerTo(topic, language).question);
    if (wantsAi && hasAi()) return ask(said);
    put({ ...said, reply: { topics: [topic], parts: [], exercises: [] } });
  };
  return (
    <>
      {newest && (
        <RoundButton
          icon="back"
          name={text.back}
          onClick={() => changeTalk(() => [])}
          className="self-start"
        />
      )}
      <div
        ref={top}
        tabIndex={newest ? 0 : -1} // a long talk can be read with the arrow keys
        data-reply={newest ? '' : undefined}
        className="fades relative -mx-(--pad) -mt-1.5 grid min-h-0 auto-rows-max grid-cols-1 content-start gap-5 overflow-y-auto px-(--pad) pt-1.5 pointer-coarse:outline-none"
      >
        {newest ? (
          talk.map((said) => (
            <div
              key={said.key}
              ref={said === newest ? last : undefined}
              className="grid grid-cols-1 gap-2.5"
            >
              <Exchange
                said={said}
                language={language}
                onAsk={tap}
                onAllow={(isOk) => {
                  setChoice(isOk);
                  void saveWantsAi(isOk);
                  ask(said, isOk);
                }}
                onHarmless={() => ask({ ...said, isHarmless: true })}
              />
            </div>
          ))
        ) : (
          <Greeting language={language} onAsk={tap} />
        )}
        {/* For who does not see that something has come. */}
        <p role="status" className="sr-only">
          {newest && <Words>{spoken(newest, language, text.please_wait)}</Words>}
        </p>
      </div>
      {newest?.reply !== 'asks' && (
        <Field language={language} isBusy={isBusy} onAsk={(words) => ask(next(words))} />
      )}
      {!newest && (
        <div className="-my-2 flex flex-wrap items-center justify-between gap-x-3">
          <p className="flex-[1_1_11rem] text-sm leading-snug text-soft">
            <Words>{hasAi() && wantsAi !== false ? ai.note : page.note}</Words>
          </p>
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

function spoken({ reply }: Said, language: Language, wait: string): string {
  if (reply === 'thinks') return wait;
  return reply === 'asks' ? answersOf(language).ai.first : inWords(reply, language);
}

/** What the app knows about the exercises and the sessions. */
function useMyself() {
  const list = useList() ?? [];
  const sessions = useSessions() ?? [];
  const goal = useMe()?.daily_goal ?? 1;
  const today = useToday();
  return { list, sessions, goal, today };
}

type GreetingProps = { language: Language; onAsk: (topic: Topic) => void };

function Greeting({ language, onAsk }: GreetingProps) {
  const text = useText();
  const { page, short } = answersOf(language);
  const topics = FIRST[useList()?.length ? 'plan' : 'new'];
  return (
    <div className="grid grid-cols-1 gap-2.5">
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
    </div>
  );
}

type FieldProps = { language: Language; isBusy: boolean; onAsk: (words: string) => void };

function Field({ language, isBusy, onAsk }: FieldProps) {
  const { page } = answersOf(language);
  const [typed, setTyped] = useState(half.typed);
  const field = useRef<HTMLInputElement>(null);
  const type = (words: string) => {
    half.typed = words;
    setTyped(words);
  };
  /** With a real keyboard the next question can follow at once. */
  const beReady = useCallback(() => {
    if (!isTouch()) field.current?.focus();
  }, []);
  useEffect(beReady, [beReady]);
  const send = (event: FormEvent) => {
    event.preventDefault();
    const words = typed.trim();
    if (!words) return field.current?.focus();
    if (isBusy) return; // one after the other, and nothing that was typed gets lost
    type('');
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
        maxLength={MOST.words}
        onChange={(event) => type(event.target.value)}
        className={`${FIELD} min-w-0 rounded-full! px-5`}
      />
      <button
        type="submit"
        aria-label={page.ask}
        aria-disabled={isBusy}
        className="grid size-13 flex-none place-items-center rounded-full bg-go text-on-go transition-transform duration-200 ease-out active:scale-90 aria-disabled:opacity-50"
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
  measure();
  return () => {
    for (const what of when) view.removeEventListener(what, measure);
  };
}
