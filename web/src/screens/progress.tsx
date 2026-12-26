import { useDeferredValue, useMemo, useState } from 'react';
import { useMe, useSessions } from '../db';
import { type Day, days, GOOD, sessionScore, summary } from '../progress';
import { useLanguage, useText } from '../text';
import { longDay, startTime, today } from '../text/dates';
import { Button } from '../ui/button';
import { Choice } from '../ui/choice';
import { Icon } from '../ui/icon';
import { Screen } from '../ui/screen';
import { DayChart } from './day-chart';

const MONTH = 30;

/** So many days before a date. */
function before(date: string, count: number): string {
  return new Date(Date.parse(date) - count * 86_400_000).toISOString().slice(0, 10);
}

export function ProgressScreen() {
  const text = useText();
  const sessions = useSessions();
  const all = useMemo(() => sessions && days(sessions), [sessions]);
  return (
    <Screen tabbed wide title={text.title_progress}>
      {all && (
        <>
          <Today day={all.find((day) => day.date === today())} />
          {all.length ? (
            <>
              <Overview all={all} />
              <History all={all} />
            </>
          ) : (
            <p className="text-soft">{text.no_history}</p>
          )}
        </>
      )}
    </Screen>
  );
}

function Today({ day }: { day: Day | undefined }) {
  const text = useText();
  const goal = useMe()?.daily_goal;
  if (!goal) return null;
  const done = Math.min(day?.parts ?? 0, goal);
  const atNight = day && !day.parts; // saved, but such a session never counted for the day
  const goals = { 1: text.goal_1, 2: text.goal_2, 3: text.goal_3 };
  return (
    <section className="flex items-center gap-4 rounded-card bg-card p-4.5">
      <div className="min-w-0 flex-1">
        <h2 className="text-xl font-bold">
          {done ? text.sessions_today(done, goal) : atNight ? text.today : text.nothing_today}
        </h2>
        {done > 0 && day && <p className="font-semibold">{text.today_score(day.score)}</p>}
        {done < goal && <p className="mt-0.5 text-soft">{atNight ? text.at_night : goals[goal]}</p>}
      </div>
      {day && day.score >= GOOD && (
        <span className="text-green">
          <Icon name="done" size={36} />
        </span>
      )}
    </section>
  );
}

/** The chart and the three numbers, for the last 30 days or for all. */
function Overview({ all }: { all: Day[] }) {
  const text = useText();
  const now = today();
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
  const facts = [
    [text.active_days, active],
    [text.average, `${average}%`],
    [text.good_days, `${good}%`],
  ];
  return (
    <section className="mt-1 grid grid-cols-1 gap-3.5">
      <h2 className={isLong ? 'sr-only' : 'font-semibold'}>{text.chart_title}</h2>
      {isLong && (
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
      )}
      <DayChart days={shown} from={isShort ? tenDays : start} to={now} />
      <p className="text-soft">{text.good_day}</p>
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(6.25rem,1fr))] gap-2 text-center">
        {facts.map(([name, value]) => (
          <div key={name} className="flex flex-col-reverse rounded-card bg-card px-1 py-3">
            <dt className="text-sm text-soft">{name}</dt>
            <dd className="text-2xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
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
    <section className="mt-2 grid grid-cols-1 gap-2.5">
      <h2 className="text-xl font-bold">{text.history}</h2>
      <ul className="grid grid-cols-1 gap-2.5">
        {newest.slice(0, rest ? count : 5).map((day) => (
          <li key={day.date} className="rounded-card bg-card px-4 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <h3 className="min-w-0 font-semibold">{longDay(day.date, language)}</h3>
              <p className="text-xl font-bold">{day.score}%</p>
            </div>
            {day.sessions.map((session) => (
              <p key={session.id} className="flex justify-between gap-3 text-soft">
                <span>
                  {text.session_line(startTime(session, language), session.done, session.target)}
                </span>
                {day.sessions.length > 1 && <span>{sessionScore(session)}%</span>}
              </p>
            ))}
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
