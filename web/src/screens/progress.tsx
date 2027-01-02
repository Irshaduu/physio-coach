import { useDeferredValue, useMemo, useState } from 'react';
import type { Me } from '../api/types';
import { useMe, useSessions } from '../db';
import { type Day, days, GOOD, sessionScore, streak, summary } from '../progress';
import { useLanguage, useText } from '../text';
import { before, longDay, startTime } from '../text/dates';
import { Button, ButtonLink } from '../ui/button';
import { Choice } from '../ui/choice';
import { Icon } from '../ui/icon';
import { Ring } from '../ui/ring';
import { Screen } from '../ui/screen';
import { useToday } from '../ui/use-today';
import { Words } from '../ui/words';
import { DayChart } from './day-chart';
import { MonthCalendar } from './month-calendar';

const MONTH = 30;

export function ProgressScreen() {
  const text = useText();
  const sessions = useSessions(true);
  const all = useMemo(() => sessions && days(sessions), [sessions]);
  const now = useToday();
  const goal = useMe()?.daily_goal;
  return (
    <Screen tabbed wide title={text.title_progress}>
      {all && goal && (
        <div className="grid grid-cols-1 gap-5 desk:grid-cols-[minmax(0,1fr)_21rem] desk:items-start desk:gap-7">
          <div className="grid min-w-0 grid-cols-1 gap-5">
            <Today day={all.find((day) => day.date === now)} goal={goal} />
            {all.length > 0 && <Overview all={all} />}
          </div>
          {all.length > 0 && <MonthCalendar all={all} />}
          {all.length ? <History all={all} /> : <NoHistory />}
        </div>
      )}
    </Screen>
  );
}

function NoHistory() {
  const text = useText();
  return (
    <div className="grid justify-items-center gap-4 rounded-card border-[1.5px] border-strong border-dashed p-7 text-center">
      <p className="max-w-sm text-soft">{text.no_history}</p>
      <div className="w-full max-w-xs">
        <ButtonLink look="second" to="/">
          {text.to_home}
        </ButtonLink>
      </div>
    </div>
  );
}

function Today({ day, goal }: { day: Day | undefined; goal: Me['daily_goal'] }) {
  const text = useText();
  const done = Math.min(day?.parts ?? 0, goal);
  const atNight = day && !day.parts; // saved, but such a session never counted for the day
  const goals = { 1: text.goal_1, 2: text.goal_2, 3: text.goal_3 };
  return (
    <section className="surface flex items-center gap-5 p-5 desk:p-7">
      <Ring part={(day?.score ?? 0) / 100} className="size-24 flex-none desk:size-28">
        <span className="text-xl font-semibold tabular-nums">{day?.score ?? 0}%</span>
      </Ring>
      <div className="min-w-0 flex-1">
        <h2>
          {done ? text.sessions_today(done, goal) : atNight ? text.today : text.nothing_today}
        </h2>
        {done < goal && <p className="mt-1 text-soft">{atNight ? text.at_night : goals[goal]}</p>}
      </div>
    </section>
  );
}

/** The four numbers and the chart, for the last 30 days or for all. */
function Overview({ all }: { all: Day[] }) {
  const text = useText();
  const now = useToday();
  const monthAgo = before(now, MONTH - 1);
  const latest = all.at(-1)?.date ?? now;
  const [range, setRange] = useState<'month' | 'all'>(latest < monthAgo ? 'all' : 'month');
  const first = all[0]?.date ?? now;
  const isLong = first < monthAgo;

  const start = isLong && range === 'month' ? monthAgo : first;
  const shown = all.filter((day) => day.date >= start && day.date <= now);
  const tenDays = before(now, 9);
  const isShort = start > tenDays; // fewer than ten would be very wide bars
  const { active, average, good } = summary(shown);
  const inARow = streak(
    all.map(({ date }) => date),
    now,
  );
  const facts: [name: string, value: string | number][] = [
    [text.days_in_a_row(inARow), inARow],
    [text.active_days(active), active],
    [text.average, `${average}%`],
    [text.good_days, `${good}%`],
  ];
  return (
    <>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 desk:grid-cols-2 broad:grid-cols-4">
        {facts.map(([name, value], index) => (
          <div key={name} className="surface flex flex-col-reverse justify-end p-4">
            <dt className="text-sm leading-snug text-soft first-letter:uppercase">
              <Words>{name}</Words>
            </dt>
            <dd
              className={`flex items-center gap-1.5 text-2xl font-semibold tabular-nums ${index ? '' : 'text-amber'}`}
            >
              {index === 0 && <Icon name="flame" size={24} />}
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <section className="surface grid grid-cols-1 gap-4 p-5 desk:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2>{text.chart_title}</h2>
            <p className="text-sm text-soft">{text.good_day}</p>
          </div>
          {isLong && (
            <div className="w-full sm:w-72">
              <Choice
                quiet
                label={text.chart_range}
                value={range}
                options={[
                  { value: 'month', name: text.last_30 },
                  { value: 'all', name: text.all_days },
                ]}
                onChange={setRange}
              />
            </div>
          )}
        </div>
        <DayChart days={shown} from={isShort ? tenDays : start} to={now} />
      </section>
    </>
  );
}

/** Newest first, a month at a time. */
function History({ all }: { all: Day[] }) {
  const text = useText();
  const language = useLanguage();
  const [count, setCount] = useState(MONTH);
  const rest = useDeferredValue(true, false); // first what is in sight
  const newest = useMemo(() => all.toReversed(), [all]);
  return (
    <section className="grid min-w-0 grid-cols-1 gap-3 desk:col-span-2">
      <h2>
        <Words>{text.history}</Words>
      </h2>
      <ul className="grid grid-cols-1 gap-2.5 desk:grid-cols-2 broad:grid-cols-3">
        {newest.slice(0, rest ? count : 5).map((day) => (
          <li key={day.date} className="surface flex items-start gap-4 px-4 py-3.5">
            <Ring part={day.score / 100} thick={11} className="mt-0.5 size-11 flex-none">
              {day.score >= GOOD && (
                <span className="text-green">
                  <Icon name="done" size={18} />
                </span>
              )}
            </Ring>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <h3 className="min-w-0 font-medium">{longDay(day.date, language)}</h3>
                <p className="text-lg font-semibold tabular-nums">{day.score}%</p>
              </div>
              {day.sessions.map((session) => (
                <p key={session.id} className="flex justify-between gap-3 text-sm text-soft">
                  <span>
                    <Words>
                      {text.session_line(
                        startTime(session, language),
                        session.done,
                        session.target,
                      )}
                    </Words>
                  </span>
                  {day.sessions.length > 1 && (
                    <span className="tabular-nums">{sessionScore(session)}%</span>
                  )}
                </p>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {newest.length > count && (
        <Button look="second" onClick={() => setCount(count + MONTH)}>
          {text.show_more}
        </Button>
      )}
    </section>
  );
}
