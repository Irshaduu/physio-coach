import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router';
import type { OpenSession } from '../coach';
import { type ListEntry, useUndo } from '../db';
import { repsOf } from '../engine';
import { exerciseOf } from '../library';
import { nameOf, useLanguage, useText } from '../text';
import { Icon } from '../ui/icon';
import { UndoMessage } from '../ui/undo-message';
import { FROM_HOME } from './go-home';
import { addressOf, newest, PlanPicture } from './plan-picture';

type HomePlanProps = {
  list: ListEntry[];
  open: OpenSession | null;
  /** The exercise on the stage. */
  now: string;
};

/**
 * What comes, in small pictures: a row on a phone, a list on a computer. A tap opens the exercise.
 * Adding one is always in sight at the end, however many there are.
 */
export function HomePlan({ list, open, now }: HomePlanProps) {
  const text = useText();
  const language = useLanguage();
  const gone = useUndo();
  const row = useRef<HTMLOListElement>(null);
  const isDone = new Set(
    open?.items.flatMap((item, index) =>
      (open.done[index] ?? 0) >= repsOf(item) ? [item.workout_id] : [],
    ),
  );
  useLayoutEffect(() => {
    show(row.current, now);
  }, [now]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new one may come a moment later
  useLayoutEffect(() => {
    if (newest.id && show(row.current, newest.id)) newest.id = null;
  }, [list]);
  return (
    <section
      aria-label={text.my_plan}
      className="min-w-0 [grid-area:plan] bare:z-10 bare:self-end bare:p-2 bare:[grid-area:stage] desk:flex desk:min-h-0 desk:flex-col"
    >
      {/* On a phone the message takes the place of the pictures, so nothing moves. Where there are none
          it lies on the coach, who rests. */}
      <UndoMessage />
      <div
        className={`flex items-center gap-1 bare:hidden desk:min-h-0 desk:flex-1 desk:flex-col desk:items-stretch desk:gap-2.5 ${gone ? 'pocket:hidden' : ''}`}
      >
        <ol
          ref={row}
          className="no-bar relative -ml-5 flex min-w-0 gap-2 overflow-x-auto py-0.5 pr-5 pl-5 pocket:fades-right sideways:-ml-0.5 sideways:pl-0.5 desk:ml-0 desk:grid desk:min-h-0 desk:flex-1 desk:content-start desk:overflow-y-auto desk:p-0.5 desk:fades-down"
        >
          {list.map((entry) => (
            <Tile
              key={entry.workout.id}
              entry={entry}
              name={nameOf(entry.workout, language)}
              isNow={entry.workout.id === now}
              isDone={isDone.has(entry.workout.id)}
            />
          ))}
        </ol>
        <Link
          to="/exercises"
          state={FROM_HOME}
          aria-label={text.add_exercise}
          className="flex min-h-12 min-w-14 flex-none items-stretch rounded-small desk:-mt-1.5 desk:items-center desk:self-center desk:rounded-full"
        >
          <span className="grid flex-1 content-center justify-items-center gap-0.5 rounded-small bg-raised px-1 text-tab leading-none font-medium text-green outline outline-line -outline-offset-1 desk:flex desk:min-h-9 desk:items-center desk:gap-1.5 desk:rounded-full desk:px-3.5 desk:text-sm">
            <Icon name="plus" size={16} />
            {text.add}
          </span>
        </Link>
      </div>
    </section>
  );
}

/** Scrolls the row to this exercise. Not with scrollIntoView: that would move the whole page as well. */
function show(row: HTMLElement | null, id: string): boolean {
  const tile = document.getElementById(`plan-${id}`);
  if (!row || !tile) return false;
  row.scrollLeft = tile.offsetLeft - 20;
  row.scrollTop = tile.offsetTop - 60;
  return true;
}

type TileProps = { entry: ListEntry; name: string; isNow: boolean; isDone: boolean };

function Tile({ entry, name, isNow, isDone }: TileProps) {
  const text = useText();
  const { workout } = entry;
  return (
    <li id={`plan-${workout.id}`} className="flex-none">
      <Link
        to={addressOf(workout)}
        aria-current={isNow ? 'step' : undefined}
        // With the Tab key: browsers are content when a corner of it is in sight.
        onFocus={({ currentTarget }) =>
          currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        }
        className="relative block overflow-hidden rounded-small after:pointer-events-none after:absolute after:inset-0 after:rounded-small after:outline-2 after:outline-line after:-outline-offset-2 aria-[current=step]:after:outline-green desk:flex desk:items-center desk:gap-4 desk:bg-card desk:pr-4"
      >
        <PlanPicture entry={entry} className="w-18 desk:w-20" />
        <span className="sr-only min-w-0 flex-1 leading-tight desk:not-sr-only">
          <strong
            className={`block font-medium wrap-anywhere ${workout.mine ? 'desk:line-clamp-2' : ''}`}
          >
            {name}
          </strong>{' '}
          <span className="text-sm text-soft">
            {text.numbers({ ...entry, moves: exerciseOf(workout.id)?.moves })}
          </span>
        </span>
        {isDone && (
          <span className="absolute inset-0 grid place-items-center bg-ground/60 text-green desk:static desk:bg-transparent">
            <Icon name="done" size={26} />
            <span className="sr-only">{text.is_done}</span>
          </span>
        )}
      </Link>
    </li>
  );
}
