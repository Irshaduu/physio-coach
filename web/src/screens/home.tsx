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
import { days, GOOD, streak } from '../progress';
import { useLanguage, useText } from '../text';
import { SmallLink } from '../ui/button';
import { InstallButton, useInstall } from '../ui/home-screen';
import { Icon } from '../ui/icon';
import { LanguageButton } from '../ui/language-button';
import { NotSaved } from '../ui/not-saved';
import { Title } from '../ui/screen';
import { useHour, useToday } from '../ui/use-today';
import { Words } from '../ui/words';
import { EmptyHome } from './empty-home';
import { ExerciseStage, GladStage } from './exercise-stage';
import { finishOf } from './finished';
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
  const list = useList(true);
  const open = useOpenSession();
  const isNew = useIsNew(true);
  if (!list || open === undefined || isNew === undefined) return <main className="flex-1" />; // still reading
  if (isNew && !open) return <FirstScreen />;
  if (!list.length && !open) return <EmptyHome />;
  return <Home list={list} open={open} />;
}

type HomeProps = { list: ListEntry[]; open: OpenSession | null };

function Home({ list, open: now }: HomeProps) {
  const text = useText();
  const language = useLanguage();
  const navigate = useNavigate();
  const [left, setLeft] = useState<HomeProps['open']>(); // what was here at Start, or at the end
  const [asks, setAsks] = useState(false); // whether to stop
  const first = useMemo(() => itemsOf(list.slice(0, 1), language)[0], [list, language]);

  // Until the session or its result is on the screen, everything stays as it was.
  const open = left === undefined ? now : left;
  const item = open ? open.items[open.cue.item] : first;
  const isOver = open?.cue.phase === 'done'; // what was left has been taken out of the plan
  const go = (begin: () => Promise<void>) => () => {
    if (left !== undefined) return;
    begin().then(
      () => navigate('/go', { state: FROM_HOME }),
      () => setLeft(undefined),
    );
    setLeft(open);
  };
  const press = go(open ? () => continueSession() : startSession);
  const finish = open && { ...FROM_HOME, ...finishOf(open.items, open.done) };
  useSpaceKey(!asks, press);

  if (!item) return null;
  return (
    <main className="player home relative">
      {open ? <PausedHead open={open} isOver={isOver} /> : <Head list={list} />}
      {isOver ? (
        <GladStage />
      ) : (
        <ExerciseStage
          item={item}
          act={open ? 'rest' : 'show'}
          mirrored={open?.cue.side === 2}
          className="text-green"
        />
      )}
      <Now
        name={isOver ? text.nothing_left : item.name}
        isOwn={!!item.own}
        more={isOver ? '' : open ? howFar(item, open.cue, text) : text.numbers(item)}
        isListed={!open}
        hasPlan={!!list.length}
      >
        {open?.away && <p>{text.paused_away}</p>}
        {open && !isOver && <Careful id={item.workout_id} />}
      </Now>
      <HomePlan list={list} open={open} now={isOver ? '' : item.workout_id} />
      <Keys>
        {open && !isOver && <Control icon="stop" name={text.stop} onClick={() => setAsks(true)} />}
        <Control
          large
          icon={isOver ? 'done' : 'play'}
          name={isOver ? text.done : open ? text.continue : text.start}
          onClick={press}
        />
        {open && !isOver && (
          <Control
            icon="skip"
            name={text.skip}
            disabled={open.cue.item === open.items.length - 1}
            onClick={go(() => continueSession(true))}
          />
        )}
      </Keys>
      {finish && asks && (
        <StopQuestion
          finish={finish}
          onContinue={press}
          onClose={() => setAsks(false)}
          onEnd={() => (finish.done ? setLeft(open) : setAsks(false))}
        />
      )}
    </main>
  );
}

const TITLE = 'text-xl tall:text-2xl low:text-base desk:text-2xl';
const ONE_LINE = 'tall:max-[24rem]:text-xl'; // on most Android phones: the coach needs the second one more
const BESIDE_PLAN = 'desk:mr-38'; // on a computer "My plan" stands there, and the list has its line

function Head({ list }: { list: ListEntry[] }) {
  const text = useText();
  const minutes = useListMinutes(list);
  const { day, goal, inARow } = useDays();
  const isDone = !!day && day.parts >= goal && day.score >= GOOD; // one of 200 times is no tick
  const greeting = useGreeting();
  // For who has just come, in the place of the greeting: so there is nothing more to look at.
  const way = useInstall();
  const isNewcomer = (useSessions()?.length ?? 0) < 3;
  return (
    <div className="[grid-area:head]">
      <NotSaved className={`mb-2 rounded-small leading-tight ${BESIDE_PLAN}`} />
      {/* With very large text the rest goes below the greeting. */}
      <div className={`flex min-h-12 flex-wrap items-center justify-end gap-x-2 ${BESIDE_PLAN}`}>
        {isDone ? (
          <p className="flex min-w-0 flex-[1_1_5.5rem] items-center gap-1.5 leading-tight font-medium text-green low:text-sm">
            <Icon name="done" size={20} />
            {text.sessions_today(goal, goal)}
          </p>
        ) : day ? (
          <p className="min-w-0 flex-[1_1_5.5rem] leading-tight text-soft low:text-sm">
            {day.parts < goal && day.sessions.length === day.parts
              ? text.sessions_today(day.parts, goal)
              : text.day_score(text.today, day.score)}
          </p>
        ) : way && isNewcomer ? (
          <InstallButton className="mr-auto low:hidden" />
        ) : (
          <p className="min-w-0 flex-[1_1_5.5rem] leading-tight text-soft low:hidden">
            <Words>{greeting}</Words>
          </p>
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
      <Title className={`${TITLE} ${ONE_LINE}`}>
        {text.exercises_count(list.length)}, {text.minutes(minutes)}
      </Title>
    </div>
  );
}

function PausedHead({ open, isOver }: { open: OpenSession; isOver: boolean }) {
  const text = useText();
  const { items, done, cue, seconds_left } = open;
  return (
    <div className="[grid-area:head]">
      <NotSaved className={`mb-2 rounded-small leading-tight ${BESIDE_PLAN}`} />
      <div className={`flex min-h-12 items-center gap-2 ${BESIDE_PLAN}`}>
        <div className="min-w-0 flex-1">
          <Title className={`${TITLE} tall:max-[26rem]:text-xl`}>{text.paused}</Title>
          {!isOver && (
            <p className="leading-snug text-soft">
              {text.workout_of(cue.item + 1, items.length)}
              <span className="low:hidden">, {text.minutes_left(toMinutes(seconds_left))}</span>
            </p>
          )}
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

type NowProps = {
  name: string;
  /** Somebody typed it, so it can be long. */
  isOwn: boolean;
  more: string;
  /** On a computer it stands in the list right below. */
  isListed: boolean;
  /** There is something in it. */
  hasPlan: boolean;
  children: ReactNode;
};

/** The exercise that comes now, and where there is room in a pause, what to be careful about. */
function Now({ name, isOwn, more, isListed, hasPlan, children }: NowProps) {
  const text = useText();
  return (
    <div className="flex min-h-0 flex-col gap-2 [grid-area:now]">
      <div
        className={`flex min-h-12 flex-none items-center gap-3 max-[18rem]:flex-wrap max-[18rem]:gap-y-1 ${isListed ? 'desk:min-h-0' : ''}`}
      >
        <div className={`min-w-0 flex-1 max-[18rem]:basis-full ${isListed ? 'desk:hidden' : ''}`}>
          <h2
            className={`text-lg leading-tight short:text-base desk:text-xl ${isOwn ? 'line-clamp-2' : ''}`}
          >
            {name}
          </h2>
          <p
            className={`text-sm leading-snug text-soft short:leading-tight desk:text-base ${isListed ? 'tiny:landscape:hidden' : 'low:hidden'}`}
          >
            {more}
          </p>
        </div>
        {hasPlan && (
          <div className="desk:absolute desk:top-(--above) desk:right-(--beside)">
            <SmallLink to="/plan" state={FROM_HOME} className="max-[23rem]:px-3">
              {/* Where it is tight, the name needs the room more. */}
              <span className="low:hidden short:max-[23rem]:hidden">
                <Icon name="edit" size={16} />
              </span>
              {text.my_plan}
            </SmallLink>
          </div>
        )}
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

/** Today, if anything counts for it already, and how many days in a row there was something. */
function useDays() {
  const sessions = useSessions();
  const goal = useMe()?.daily_goal ?? 1;
  const today = useToday();
  return useMemo(() => {
    const all = days(sessions ?? []);
    const day = all.find(({ date, parts }) => date === today && parts > 0);
    const dates = all.map(({ date }) => date);
    return { day, goal, inARow: streak(dates, today) };
  }, [sessions, goal, today]);
}
