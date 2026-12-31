import type { Cue, Item } from '../engine';
import { type Texts, useText } from '../text';
import { Words } from '../ui/words';

type SessionNowProps = {
  item: Item;
  cue: Cue;
  /** What to do: Hold, Relax, Rest … */
  word: string;
  /** What the coach says in its place, to cheer. */
  cheer?: string;
  /** What the coach says at the end of an exercise, where no seconds follow. */
  end?: string;
};

/** How wide the widest number up to this one is, compared with its height: digits differ here. */
const widthUpTo = (most: number) =>
  most < 10 ? 0.62 : most < 40 ? 1.17 : most < 100 ? 1.24 : 1.87;

/**
 * What to do now and how often it was done, and beside it the second that is counted. While it
 * counts nothing here changes its size, or the coach above would jump.
 */
export function SessionNow({ item, cue, word, cheer, end }: SessionNowProps) {
  const text = useText();
  // The largest number that comes in this exercise, or in this rest.
  const most = cue.phase === 'break' ? cue.of : Math.max(item.hold_seconds, item.rest_seconds);
  const size = word === text.keep_moving ? 'word-long' : 'text-word';
  return (
    <div className="flex min-h-[max(var(--now),0.8*var(--text-count))] items-end justify-between gap-3 [grid-area:now]">
      <div className="min-w-0 flex-1">
        <p
          className={`relative grid min-h-[calc(1.25*var(--text-word))] content-end leading-tight font-semibold ${size}`}
        >
          {cheer ? (
            // Two lines have no room of their own, so they grow up into the gap below the coach.
            <span className="absolute inset-x-0 bottom-0 text-base font-medium text-violet max-[19rem]:text-sm min-[22rem]:text-lg sideways:text-base low:text-sm">
              {cheer}
            </span>
          ) : (
            <Words>{word}</Words>
          )}
        </p>
        <Times item={item} cue={cue} side={!end} />
      </div>
      {end && <p className="max-w-[48%] self-center text-soft">{end}</p>}
      {!end && !cheer && (
        <p
          style={{ minWidth: `${0.05 + widthUpTo(most)}em` }}
          className={`-mr-[0.02em] self-center pr-[0.05em] text-right leading-[0.8] font-bold tracking-tighter text-ink ${most > 99 ? 'count-long' : 'text-count'}`}
        >
          {cue.second || ''}
        </p>
      )}
    </div>
  );
}

/** While nothing of the exercise is done yet, there is only how much there is to do. */
const isBefore = ({ phase, rep }: Cue) => phase !== 'switch' && (phase === 'break' || !rep);

/** "3 of 10, first side", in one line. */
export function howFar(item: Item, cue: Cue, text: Texts): string {
  if (isBefore(cue)) return text.numbers(item);
  const side = item.both_sides ? `, ${text.side_of(cue.side)}` : '';
  return text.times_of(cue.rep, item.reps) + side;
}

const MOST = 12; // dots; more are only a number

type TimesProps = {
  item: Item;
  cue: Cue;
  /** Says which side it is, for exercises that have two. False: only where it has its own line. */
  side?: boolean;
};

/** How many times are done, as a number and as dots. Each side counts from one again. */
export function Times({ item, cue, side = true }: TimesProps) {
  const text = useText();
  if (isBefore(cue)) {
    return <p className="leading-snug font-medium text-soft low:text-sm">{text.numbers(item)}</p>;
  }
  const { reps } = item;
  const before = (cue.side - 1) * reps; // done with the other side
  return (
    <>
      <p className="text-xl leading-snug font-medium text-ink tabular-nums">
        {text.times_of(cue.rep, reps)}
        {/* Below it on a narrow phone: there it would fit beside "9 of 10", but not "10 of 10". */}
        {item.both_sides && (
          <span className={`text-sm text-soft max-[21rem]:block ${side ? '' : 'hidden'}`}>
            <span className="max-[21rem]:hidden">, </span>
            {text.side_of(cue.side)}
          </span>
        )}
      </p>
      {reps <= MOST && (
        <div aria-hidden="true" className="mt-1.5 flex gap-1.5">
          {Array.from({ length: reps }, (_, index) => {
            const now = index + 1 === cue.rep;
            const colour = before + index < cue.done ? 'bg-go' : now ? 'bg-current' : 'bg-strong';
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: the dots never change places
              <span key={index} className={`size-2 rounded-full ${colour}`} />
            );
          })}
        </div>
      )}
    </>
  );
}
