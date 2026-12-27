import { useMemo } from 'react';
import { Link } from 'react-router';
import { useMe, useSessions } from '../db';
import { type Day, days, streak } from '../progress';
import { useLanguage, useText } from '../text';
import { before, longDay, weekday } from '../text/dates';
import { Icon } from '../ui/icon';
import { Ring } from '../ui/ring';
import { useToday } from '../ui/use-today';

/** The last seven days as rings, today at the end, and how many days in a row. */
export function Week() {
  const text = useText();
  const sessions = useSessions();
  const goal = useMe()?.daily_goal ?? 1;
  const all = useMemo(
    () => new Map(days(sessions ?? []).map((day) => [day.date, day])),
    [sessions],
  );
  const now = useToday();
  const week = Array.from({ length: 7 }, (_, index) => before(now, 6 - index));
  const inARow = streak([...all.keys()], now);
  const done = Math.min(all.get(now)?.parts ?? 0, goal);
  return (
    <section className="surface p-4 desk:p-6">
      <div className="mb-3.5 flex items-center justify-between gap-x-3 desk:mb-5 desk:flex-wrap">
        <h2 className="pocket:text-base pocket:font-medium">{text.sessions_today(done, goal)}</h2>
        {inARow > 1 && (
          <Link
            to="/progress"
            className="-my-3 flex min-h-12 min-w-12 desk:my-0 flex-none items-center justify-end gap-1.5 rounded-full font-semibold text-amber"
          >
            <Icon name="flame" size={20} />
            {inARow}
            <span className="sr-only desk:not-sr-only desk:font-normal desk:text-soft">
              {text.days_in_a_row(inARow)}
            </span>
          </Link>
        )}
      </div>
      <ol className="grid grid-cols-7 gap-1 desk:gap-1.5">
        {week.map((date) => (
          <DayRing key={date} date={date} day={all.get(date)} now={date === now} />
        ))}
      </ol>
    </section>
  );
}

function DayRing({ date, day, now }: { date: string; day: Day | undefined; now: boolean }) {
  const text = useText();
  const language = useLanguage();
  const name = longDay(date, language);
  return (
    <li className="grid justify-items-center gap-1.5">
      <Ring
        part={(day?.score ?? 0) / 100}
        thick={11}
        className={`w-full max-w-10 aspect-square rounded-full ${now ? 'bg-raised' : ''}`}
      >
        {day && day.score >= 100 ? (
          <span className="text-green">
            <Icon name="done" size={16} />
          </span>
        ) : (
          <span aria-hidden="true" className="text-tab font-medium text-soft tabular-nums">
            {Number(date.slice(8))}
          </span>
        )}
      </Ring>
      <span
        aria-hidden="true"
        className={`text-tab ${now ? 'font-semibold text-green' : 'text-soft'}`}
      >
        {weekday(date, language)}
      </span>
      <span className="sr-only">
        {day ? text.day_score(name, day.score) : text.day_empty(name)}
      </span>
    </li>
  );
}
