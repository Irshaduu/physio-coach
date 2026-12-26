import type { RunView } from '../coach';
import { type Cue, type Item, repsOf } from '../engine';
import { useText } from '../text';

type Items = RunView['items'];

/** One piece for each exercise of the session; each fills up on its own. */
export function SessionBar({ items, done, at }: { items: Items; done: number[]; at: number }) {
  return (
    <div aria-hidden="true" className="flex gap-1">
      {items.map((item, index) => (
        <span
          key={item.workout_id}
          className={`h-1.5 min-w-0 flex-1 overflow-hidden rounded-full ${index === at ? 'bg-strong' : 'bg-track'}`}
        >
          <span
            className="block h-full origin-left rounded-full bg-go transition-transform duration-500"
            style={{ transform: `scaleX(${(done[index] ?? 0) / repsOf(item)})` }}
          />
        </span>
      ))}
    </div>
  );
}

const MOST = 12; // dots of one side; more are only a number

/** How many times are done, as a number and as dots. Both sides have their own. */
export function Times({ item, cue }: { item: Item; cue: Cue }) {
  const text = useText();
  if (cue.phase === 'break' || !cue.rep) {
    return <p className="font-medium text-soft">{text.numbers(item)}</p>;
  }
  const { reps } = item;
  const sides = item.both_sides ? [1, 2] : [1];
  return (
    <>
      <p className="text-xl font-medium text-ink tabular-nums">
        {text.times_of(cue.rep, reps)}
        {item.both_sides && <span className="text-soft">, {text.side_of(cue.side)}</span>}
      </p>
      {reps <= MOST && (
        <div aria-hidden="true" className="flex gap-4 py-1.5 sideways:hidden">
          {sides.map((side) => (
            <span key={side} className="flex gap-1.5">
              {Array.from({ length: reps }, (_, index) => {
                const nth = (side - 1) * reps + index;
                const now = side === cue.side && index + 1 === cue.rep;
                const colour = nth < cue.done ? 'bg-go' : now ? 'bg-current' : 'bg-strong';
                return (
                  // biome-ignore lint/suspicious/noArrayIndexKey: the dots never change places
                  <span key={index} className={`size-2 rounded-full ${colour}`} />
                );
              })}
            </span>
          ))}
        </div>
      )}
    </>
  );
}
