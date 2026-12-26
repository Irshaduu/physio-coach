import type { Day } from '../progress';
import { useLanguage, useText } from '../text';
import { shortDay } from '../text/dates';

const GOOD = 70;
const numberOf = (date: string) => Date.parse(date) / 86_400_000;

type DayChartProps = { days: Day[]; from: string; to: string };

/**
 * One bar for each day between two dates; days without a session stay empty. All bars together are
 * two shapes, so 400 days are as light as ten.
 */
export function DayChart({ days, from, to }: DayChartProps) {
  const text = useText();
  const language = useLanguage();
  const start = numberOf(from);
  const count = numberOf(to) - start + 1;
  const gap = count > 60 ? 0 : 0.2;
  const bars = (some: Day[]) =>
    some
      .map(({ date, score }) => {
        const height = Math.max(score, 1.5); // a bad day is not the same as no session
        return `M${numberOf(date) - start + gap / 2} 100v${-height}h${1 - gap}v${height}z`;
      })
      .join('');

  const [first, last] = [days[0], days.at(-1)];
  if (!first || !last) return null;
  const words = text.chart_words(
    days.length,
    shortDay(first.date, language),
    first.score,
    shortDay(last.date, language),
    last.score,
  );
  return (
    <div>
      <svg
        role="img"
        aria-label={words}
        viewBox={`0 0 ${count} 100`}
        preserveAspectRatio="none"
        className="h-38 w-full border-b border-line"
      >
        <path d={bars(days.filter((day) => day.score >= GOOD))} className="fill-green" />
        <path d={bars(days.filter((day) => day.score < GOOD))} className="fill-dull-green" />
        <path
          d={`M0 ${100 - GOOD}H${count}`}
          vectorEffect="non-scaling-stroke"
          strokeDasharray="4 5"
          className="stroke-soft"
        />
      </svg>
      <div aria-hidden="true" className="mt-1 flex justify-between text-sm text-soft">
        <span>{shortDay(from, language)}</span>
        <span>{text.today}</span>
      </div>
    </div>
  );
}
