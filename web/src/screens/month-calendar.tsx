import { useMemo, useState } from 'react';
import type { Day } from '../progress';
import { useLanguage, useText } from '../text';
import { longDay, monthOf, weekday } from '../text/dates';
import { RoundButton } from '../ui/button';
import { Ring } from '../ui/ring';
import { useToday } from '../ui/use-today';

const DAY = 86_400_000;
const at = (date: string, by: number) =>
  new Date(Date.parse(date) + by * DAY).toISOString().slice(0, 10);
/** The first day of a month, so many months later. */
const monthAfter = (date: string, by: number) => {
  const first = new Date(`${date.slice(0, 7)}-01T00:00:00Z`);
  first.setUTCMonth(first.getUTCMonth() + by);
  return first.toISOString().slice(0, 10);
};

/** A month of rings: a glance shows whether the exercises have become a habit. */
export function MonthCalendar({ all }: { all: Day[] }) {
  const text = useText();
  const language = useLanguage();
  const now = useToday();
  const [month, setMonth] = useState(monthAfter(now, 0));
  const byDate = useMemo(() => new Map(all.map((day) => [day.date, day])), [all]);
  const oldest = monthAfter(all[0]?.date ?? now, 0);
  const next = monthAfter(month, 1);
  const count = Math.round((Date.parse(next) - Date.parse(month)) / DAY);
  const empty = (new Date(month).getUTCDay() + 6) % 7; // the week begins on Monday
  return (
    <section className="surface p-5 desk:p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2>{monthOf(month, language)}</h2>
        <div className="-mr-1.5 flex gap-1.5">
          <RoundButton
            icon="back"
            name={text.month_before}
            aria-disabled={month <= oldest}
            onClick={() => month > oldest && setMonth(monthAfter(month, -1))}
          />
          <RoundButton
            icon="next"
            name={text.month_after}
            aria-disabled={next > now}
            onClick={() => next <= now && setMonth(next)}
          />
        </div>
      </div>
      <div aria-hidden="true" className="grid grid-cols-7 pb-1.5 text-center text-tab text-soft">
        {Array.from({ length: 7 }, (_, index) => {
          const date = at('2026-12-21', index); // a Monday
          return <span key={date}>{weekday(date, language)}</span>;
        })}
      </div>
      <ol className="grid grid-cols-7 gap-1">
        {Array.from({ length: count }, (_, index) => {
          const date = at(month, index);
          const day = byDate.get(date);
          const name = longDay(date, language);
          return (
            <li
              key={date}
              style={index ? undefined : { gridColumnStart: empty + 1 }}
              className="grid place-items-center"
            >
              {day ? (
                <Ring part={day.score / 100} thick={11} className="aspect-square w-full max-w-10">
                  <span aria-hidden="true" className="text-tab font-medium tabular-nums">
                    {index + 1}
                  </span>
                </Ring>
              ) : (
                <span
                  aria-hidden="true"
                  className={`grid aspect-square w-full max-w-10 place-items-center rounded-full text-tab tabular-nums ${date > now ? 'text-faint' : 'text-soft'} ${date === now ? 'outline-2 outline-strong -outline-offset-2' : ''}`}
                >
                  {index + 1}
                </span>
              )}
              {date <= now && (
                <span className="sr-only">
                  {day ? text.day_score(name, day.score) : text.day_empty(name)}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
