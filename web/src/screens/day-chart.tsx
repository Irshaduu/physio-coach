import { type PointerEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type Day, GOOD } from '../progress';
import { useLanguage, useText } from '../text';
import { longDay, shortDay } from '../text/dates';

const numberOf = (date: string) => Date.parse(date) / 86_400_000;
const LEVELS = [0, 25, 50, 75, 100];
const [TOP, BOTTOM, LEFT, RIGHT] = [14, 28, 44, 16];
const MOST_DOTS = 45;

type DayChartProps = { days: Day[]; from: string; to: string };
type Spot = { x: number; y: number };

/**
 * The score of every day with a session, between two dates. A missed day has no dot. The same
 * numbers stand in the list below the chart.
 */
export function DayChart({ days, from, to }: DayChartProps) {
  const text = useText();
  const language = useLanguage();
  const place = useRef<HTMLDivElement>(null);
  const wide = useWidth(place);
  const high = wide > 560 ? 280 : 210;
  const [near, setNear] = useState<number | null>(null);

  const start = numberOf(from);
  const span = Math.max(1, numberOf(to) - start);
  const spots = useMemo(
    () =>
      days.map(({ date, score }) => ({
        x: LEFT + ((numberOf(date) - start) / span) * (wide - LEFT - RIGHT),
        y: TOP + (1 - score / 100) * (high - TOP - BOTTOM),
      })),
    [days, start, span, wide, high],
  );
  const [first, last] = [days[0], days.at(-1)];
  if (!first || !last) return null;

  const level = (score: number) => TOP + (1 - score / 100) * (high - TOP - BOTTOM);
  const line = smooth(spots);
  const [begin, end] = [spots[0] as Spot, spots.at(-1) as Spot];
  const words = text.chart_words(
    days.length,
    shortDay(first.date, language),
    first.score,
    shortDay(last.date, language),
    last.score,
  );
  const point = (event: PointerEvent) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    let best = 0;
    for (const [index, spot] of spots.entries()) {
      if (Math.abs(spot.x - x) < Math.abs((spots[best] as Spot).x - x)) best = index;
    }
    setNear(best);
  };
  // With another range the day that somebody pointed at may be gone.
  const [day, spot] = near === null ? [] : [days[near], spots[near]];
  const shown = day && spot ? { day, spot } : null;
  return (
    <div ref={place} className="relative">
      <svg
        role="img"
        aria-label={words}
        width={wide}
        height={high}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setNear(null)}
        className="block max-w-full touch-pan-y overflow-visible"
      >
        <defs>
          <linearGradient id="below" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--color-go)" stopOpacity=".3" />
            <stop offset="1" stopColor="var(--color-go)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g className="fill-soft text-sm tabular-nums">
          {LEVELS.map((score) => (
            <g key={score}>
              <path d={`M${LEFT} ${level(score)}H${wide - RIGHT}`} className="stroke-line" />
              <text x={LEFT - 8} y={level(score)} dy=".35em" textAnchor="end">
                {score}%
              </text>
            </g>
          ))}
          <text x={LEFT} y={high - 6}>
            {shortDay(from, language)}
          </text>
          <text x={wide - RIGHT} y={high - 6} textAnchor="end">
            {text.today}
          </text>
        </g>
        <path
          d={`M${LEFT} ${level(GOOD)}H${wide - RIGHT}`}
          strokeDasharray="6 5"
          strokeWidth="1.5"
          className="stroke-soft"
        />
        {spots.length > 1 && (
          <path d={`${line}L${end.x} ${level(0)}L${begin.x} ${level(0)}Z`} fill="url(#below)" />
        )}
        <path
          d={line}
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-green"
        />
        {shown && (
          <path d={`M${shown.spot.x} ${TOP}V${level(0)}`} className="stroke-soft" strokeWidth="1" />
        )}
        <g className="fill-green stroke-card" strokeWidth="2">
          {spots.length <= MOST_DOTS &&
            spots.map((spot, index) => (
              <circle key={days[index]?.date} cx={spot.x} cy={spot.y} r={index === near ? 7 : 5} />
            ))}
          {spots.length > MOST_DOTS && <circle cx={end.x} cy={end.y} r="5" />}
          {spots.length > MOST_DOTS && shown && (
            <circle cx={shown.spot.x} cy={shown.spot.y} r="6" />
          )}
        </g>
      </svg>
      {shown && (
        <p
          aria-hidden="true"
          style={{
            transform: `translate(${Math.min(wide - 150, Math.max(0, shown.spot.x - 75))}px, ${Math.max(0, shown.spot.y - 74)}px)`,
          }}
          className="pointer-events-none absolute top-0 left-0 w-37.5 rounded-small bg-raised px-3 py-1.5 text-center text-sm shadow-card outline outline-line"
        >
          <strong className="block text-lg leading-tight font-semibold tabular-nums">
            {shown.day.score}%
          </strong>
          <span className="block leading-tight text-soft">{longDay(shown.day.date, language)}</span>
        </p>
      )}
    </div>
  );
}

function useWidth(place: React.RefObject<HTMLElement | null>): number {
  const [wide, setWide] = useState(320);
  useLayoutEffect(() => {
    const element = place.current;
    if (!element) return;
    const read = () => setWide(Math.max(200, element.clientWidth));
    read();
    if (!('ResizeObserver' in window)) return;
    const size = new ResizeObserver(read);
    size.observe(element);
    return () => size.disconnect();
  }, [place]);
  return wide;
}

/** A soft line through all spots that never goes above or below what was measured. */
function smooth(spots: Spot[]): string {
  const [first] = spots;
  if (!first) return '';
  const slopes = spots.slice(1).map((spot, index) => {
    const before = spots[index] as Spot;
    return (spot.y - before.y) / (spot.x - before.x || 1);
  });
  const tilt = spots.map((_, index) => {
    const [left, right] = [slopes[index - 1], slopes[index]];
    if (left === undefined || right === undefined) return 0;
    return left * right <= 0 ? 0 : (2 * left * right) / (left + right);
  });
  let path = `M${first.x} ${first.y}`;
  for (const [index, spot] of spots.slice(1).entries()) {
    const before = spots[index] as Spot;
    const third = (spot.x - before.x) / 3;
    const one = `${before.x + third} ${before.y + third * (tilt[index] as number)}`;
    const two = `${spot.x - third} ${spot.y - third * (tilt[index + 1] as number)}`;
    path += `C${one} ${two} ${spot.x} ${spot.y}`;
  }
  return path;
}
