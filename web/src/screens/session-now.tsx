import type { Cue, Item } from '../engine';
import { useText } from '../text';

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
    <div className="flex min-h-24 items-end justify-between gap-3 [grid-area:now] tall:min-h-28 short:min-h-21 desk:min-h-48">
      <div className="min-w-0 flex-1">
        <p
          className={`grid min-h-[calc(1.25*var(--text-word))] content-end leading-tight ${cheer ? 'text-lg font-medium text-violet' : `font-semibold ${size}`}`}
        >
          {cheer ?? word}
        </p>
        <Times item={item} cue={cue} dots={!cheer} />
      </div>
      {end && <p className="max-w-[48%] self-center text-soft">{end}</p>}
      {!end && !cheer && (
        <p
          style={{ minWidth: `${0.55 * String(most).length}em` }}
          className={`-mr-[0.02em] min-h-[0.8em] self-center pr-[0.05em] text-right leading-[0.8] font-bold tracking-tighter text-ink tabular-nums ${most > 99 ? 'text-count-long' : 'text-count'}`}
        >
          {cue.second || ''}
        </p>
      )}
    </div>
  );
}

const MOST = 12; // dots; more are only a number

/** How many times are done, as a number and as dots. Each side counts from one again. */
export function Times({ item, cue, dots = true }: { item: Item; cue: Cue; dots?: boolean }) {
  const text = useText();
  if (cue.phase === 'break' || !cue.rep) {
    return <p className="font-medium text-soft">{text.numbers(item)}</p>;
  }
  const { reps } = item;
  const before = (cue.side - 1) * reps; // done with the other side
  return (
    <>
      <p className="text-xl leading-snug font-medium text-ink tabular-nums">
        {text.times_of(cue.rep, reps)}
        {item.both_sides && <span className="text-base text-soft">, {text.side_of(cue.side)}</span>}
      </p>
      {dots && reps <= MOST && (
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
