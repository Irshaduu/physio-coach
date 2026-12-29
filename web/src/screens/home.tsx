import { type ReactNode, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  continueSession,
  itemsOf,
  type OpenSession,
  startSession,
  useListMinutes,
  useOpenSession,
} from '../coach';
import { type ListEntry, useIsNew, useList, useMe, useSessions } from '../db';
import { type Item, repsOf } from '../engine';
import { days, streak } from '../progress';
import { useLanguage, useText } from '../text';
import { Icon } from '../ui/icon';
import { LanguageButton } from '../ui/language-button';
import { NotSaved } from '../ui/not-saved';
import { Title } from '../ui/screen';
import { useHour, useToday } from '../ui/use-today';
import { EmptyHome } from './empty-home';
import { ExerciseStage } from './exercise-stage';
import { FirstScreen } from './first';
import { FROM_HOME } from './go-home';
import { HomePlan } from './home-plan';
import { howFar } from './session-now';
import { Careful, Control, Keys, SessionBar, toMinutes } from './session-parts';
import { StopQuestion } from './stop-question';
import { useSpaceKey } from './use-space-key';

/**
 * Where people land: the session while it rests, before Start and in every pause. All there is can be
 * reached from here, and Start, Pause and Continue are the same button at the same place.
 */
export function HomeScreen() {
  const list = useList();
  const open = useOpenSession();
  const isNew = useIsNew();
  if (!list || open === undefined || isNew === undefined) return <main className="flex-1" />; // still reading
  if (isNew && !open) return <FirstScreen />;
  if (!list.length && !open) return <EmptyHome />;
  return <Home list={list} open={open} />;
}

const sum = (numbers: number[]) => numbers.reduce((total, each) => total + each, 0);

type HomeProps = { list: ListEntry[]; open: OpenSession | null };

function Home({ list, open: now }: HomeProps) {
  const text = useText();
  const language = useLanguage();
  const navigate = useNavigate();
  const [left, setLeft] = useState<HomeProps['open']>(); // what was here when the session began
  const [asks, setAsks] = useState(false); // whether to stop
  const first = useMemo(() => itemsOf(list.slice(0, 1), language)[0], [list, language]);

  // Until the session is on the screen, everything stays as it was.
  const open = left === undefined ? now : left;
  const item = open ? open.items[open.cue.item] : first;
  const go = (begin: () => Promise<void>) => () => {
    if (left !== undefined) return;
    begin().then(
      () => navigate('/go', { state: FROM_HOME }),
      () => setLeft(undefined),
    );
    setLeft(open);
  };
  const press = go(open ? () => continueSession() : startSession);
  useSpaceKey(!asks, press);

  if (!item) return null;
  return (
    <main className="player home">
      {open ? <PausedHead open={open} /> : <Head list={list} />}
      <ExerciseStage
        item={item}
        act={open ? 'rest' : 'show'}
        mirrored={open?.cue.side === 2}
        className="text-green"
      />
      <Now item={item} more={open ? howFar(item, open.cue, text) : text.numbers(item)}>
        {open?.away && <p>{text.paused_away}</p>}
        {open && <Careful id={item.workout_id} />}
      </Now>
      <HomePlan list={list} open={open} now={item.workout_id} />
      <Keys>
        {open && <Control icon="stop" name={text.stop} onClick={() => setAsks(true)} />}
        <Control large icon="play" name={open ? text.continue : text.start} onClick={press} />
        {open && (
          <Control
            icon="skip"
            name={text.skip}
            disabled={open.cue.item === open.items.length - 1}
            onClick={go(() => continueSession(true))}
          />
        )}
      </Keys>
      {open && asks && (
        <StopQuestion
          finish={{ ...FROM_HOME, done: sum(open.done), target: sum(open.items.map(repsOf)) }}
          onContinue={press}
          onClose={() => setAsks(false)}
        />
      )}
    </main>
  );
}

const TITLE = 'text-xl tall:text-2xl low:text-base desk:text-2xl';

function Head({ list }: { list: ListEntry[] }) {
  const text = useText();
  const minutes = useListMinutes(list);
  const { done, goal, inARow } = useDays();
  const greeting = useGreeting();
  return (
    <div className="[grid-area:head]">
      <NotSaved className="mb-2 rounded-small leading-tight" />
      {/* With very large text the rest goes below the greeting. */}
      <div className="flex min-h-12 flex-wrap items-center justify-end gap-x-2">
        {done ? (
          <p className="flex min-w-0 flex-[1_1_5.5rem] items-center gap-1.5 leading-tight font-medium text-green">
            <Icon name="done" size={20} />
            {text.sessions_today(done, goal)}
          </p>
        ) : (
          <p className="min-w-0 flex-[1_1_5.5rem] leading-tight text-soft">{greeting}</p>
        )}
        {inARow > 1 && (
          <Link
            to="/progress"
            className="flex min-h-12 min-w-12 flex-none items-center justify-center gap-1 rounded-full px-1 font-semibold text-amber tabular-nums"
          >
            <Icon name="flame" size={20} />
            {inARow}
            <span className="sr-only">{text.days_in_a_row(inARow)}</span>
          </Link>
        )}
        <HeadLanguage />
      </div>
      <Title className={TITLE}>
        {text.exercises_count(list.length)}, {text.minutes(minutes)}
      </Title>
    </div>
  );
}

function PausedHead({ open }: { open: OpenSession }) {
  const text = useText();
  const { items, done, cue, seconds_left } = open;
  return (
    <div className="[grid-area:head]">
      <NotSaved className="mb-2 rounded-small leading-tight" />
      <div className="flex min-h-12 items-center gap-2">
        <div className="min-w-0 flex-1">
          <Title className={TITLE}>{text.paused}</Title>
          <p className="leading-snug text-soft">
            {text.workout_of(cue.item + 1, items.length)},{' '}
            {text.minutes_left(toMinutes(seconds_left))}
          </p>
        </div>
        <HeadLanguage />
      </div>
      <div className="mt-2 low:mt-1">
        <SessionBar items={items} done={done} at={cue.item} />
      </div>
    </div>
  );
}

/** On a computer the bar at the side has it. */
function HeadLanguage() {
  return <LanguageButton className="-mr-2 flex-none px-2 text-green desk:hidden" />;
}

/** The exercise that comes now, and where there is room in a pause, what to be careful about. */
function Now({ item, more, children }: { item: Item; more: string; children: ReactNode }) {
  const text = useText();
  return (
    <div className="flex min-h-0 flex-col gap-2 [grid-area:now]">
      <div className="flex min-h-12 flex-none items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2
            className={`text-lg leading-tight short:text-base desk:text-xl ${item.own ? 'line-clamp-2' : ''}`}
          >
            {item.name}
          </h2>
          <p className="text-sm leading-snug text-soft low:hidden desk:text-base">{more}</p>
        </div>
        <Link
          to="/plan"
          className="flex min-h-12 flex-none items-center gap-2 rounded-full bg-raised px-4 font-medium outline outline-line -outline-offset-1 max-[23rem]:px-3"
        >
          <Icon name="edit" size={18} />
          {text.change}
        </Link>
      </div>
      <div className="fades grid max-h-32 min-h-0 content-start gap-1.5 overflow-y-auto leading-snug text-soft empty:hidden short:hidden sideways:hidden desk:not-tall:hidden">
        {children}
      </div>
    </div>
  );
}

/** Good morning, Asha. */
function useGreeting(): string {
  const text = useText();
  const name = useMe()?.name ?? '';
  const hour = useHour();
  if (hour >= 4 && hour < 12) return text.good_morning(name);
  return hour >= 12 && hour < 17 ? text.good_afternoon(name) : text.good_evening(name);
}

/** What was done today, and how many days in a row there was something. */
function useDays() {
  const sessions = useSessions();
  const goal = useMe()?.daily_goal ?? 1;
  const today = useToday();
  return useMemo(() => {
    const all = days(sessions ?? []);
    const parts = all.find(({ date }) => date === today)?.parts ?? 0;
    const dates = all.map(({ date }) => date);
    return { done: Math.min(parts, goal), goal, inARow: streak(dates, today) };
  }, [sessions, goal, today]);
}
