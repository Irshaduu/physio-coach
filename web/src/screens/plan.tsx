import { memo, useDeferredValue, useLayoutEffect, useState } from 'react';
import { Link, useNavigationType } from 'react-router';
import { type ListEntry, moveWorkout } from '../db';
import { exerciseOf } from '../library';
import { type Texts, useLanguage, useText, workoutName } from '../text';
import { RoundButton } from '../ui/button';
import { Icon } from '../ui/icon';
import { Picture } from '../ui/stage';

/** My exercises, in the order in which the coach goes through them. */
export function Plan({ list }: { list: ListEntry[] }) {
  const text = useText();
  const language = useLanguage();
  // A long plan: first what is in sight. On the way back all of it, or the place is not there yet.
  const rest = useDeferredValue(true, useNavigationType() === 'POP');
  const [ordering, setOrdering] = useState(false);
  useLayoutEffect(() => {
    const card = saved && document.getElementById(saved);
    if (!card) return; // not read yet, or the end of a long plan, which comes a moment later
    card.scrollIntoView({ block: 'center' });
    saved = null;
  });

  const order = ordering && list.length > 1;
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2>{text.my_plan}</h2>
        <div className="flex gap-2">
          {list.length > 1 && (
            <button
              type="button"
              aria-label={order ? undefined : text.change_order}
              title={order ? undefined : text.change_order}
              onClick={() => setOrdering(!order)}
              className={`grid h-12 min-w-12 place-items-center rounded-full bg-raised font-medium outline outline-line -outline-offset-1 ${order ? 'px-5 text-green' : ''}`}
            >
              {order ? text.order_done : <Icon name="order" />}
            </button>
          )}
          <Link
            to="/exercises"
            aria-label={text.add_exercise}
            title={text.add_exercise}
            className="grid size-12 place-items-center rounded-full bg-raised text-green outline outline-line -outline-offset-1"
          >
            <Icon name="plus" />
          </Link>
        </div>
      </div>
      <ol
        className={`grid grid-cols-1 gap-2.5 ${order ? '' : 'desk:grid-cols-2 desk:gap-4 broad:grid-cols-3'}`}
      >
        {(rest ? list : list.slice(0, 10)).map((entry, index) => (
          <li key={entry.workout.id} id={entry.workout.id} className="min-w-0">
            {order ? (
              <OrderCard
                id={entry.workout.id}
                name={workoutName(entry.workout, language)}
                photo={entry.photo}
                drawn={!entry.workout.mine}
                part={entry.workout.body_part}
                text={text}
                first={index === 0}
                last={index === list.length - 1}
              />
            ) : (
              <PlanCard
                entry={entry}
                name={workoutName(entry.workout, language)}
                text={text}
                number={index + 1}
              />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

let saved: string | null = null;

/** The plan opens at this exercise next time. Without it, a new one would be far below, unseen. */
export function openPlanAt(id: string): void {
  saved = id;
}

/** Ready-made ones open with their steps, own ones as a form. */
export const addressOf = ({ id, mine }: ListEntry['workout']) =>
  mine ? `/workouts/${id}` : `/exercises/${id}`;

export function PlanPicture({ entry, className }: { entry: ListEntry; className?: string }) {
  const { workout, photo } = entry;
  return (
    <Picture
      name={workout.name}
      photo={photo}
      drawn={!workout.mine}
      part={workout.body_part}
      className={className}
    />
  );
}

/** A name that somebody typed can be long, so it is shortened. Those of the library never are. */
const NAME = 'text-lg leading-snug font-medium wrap-anywhere';

// The cards get their texts from the plan: asking for the language a hundred times is slow.
type PlanCardProps = { entry: ListEntry; name: string; text: Texts; number: number };

function PlanCard({ entry, name, text, number }: PlanCardProps) {
  const moves = exerciseOf(entry.workout.id)?.moves;
  return (
    <Link
      to={addressOf(entry.workout)}
      className="surface flex h-full items-center gap-3.5 p-2.5 transition-transform duration-200 ease-out active:scale-[.985] desk:flex-col desk:items-stretch desk:gap-0 desk:p-0"
    >
      <span className="relative flex-none">
        <PlanPicture
          entry={entry}
          className="w-26 rounded-field desk:w-full desk:rounded-b-none desk:rounded-t-card"
        />
        <span
          aria-hidden="true"
          className="absolute top-1.5 left-1.5 grid size-6.5 place-items-center rounded-full bg-ground/80 text-sm font-semibold text-ink desk:top-3 desk:left-3 desk:size-8"
        >
          {number}
        </span>
      </span>
      <span className="min-w-0 flex-1 desk:p-4">
        <strong className={`${NAME} ${entry.workout.mine ? 'line-clamp-3' : 'block'}`}>
          {name}
        </strong>{' '}
        <span className="mt-0.5 block text-sm leading-snug text-soft">
          {text.numbers({ ...entry, moves })}
        </span>
      </span>
      <span className="text-soft max-[22rem]:hidden desk:hidden">
        <Icon name="next" size={20} />
      </span>
    </Link>
  );
}

type OrderCardProps = {
  id: string;
  name: string;
  photo: string | null;
  drawn: boolean;
  part: string | null;
  text: Texts;
  first: boolean;
  last: boolean;
};

/** A move changes only the cards that move. */
const OrderCard = memo(function OrderCard(props: OrderCardProps) {
  const { id, name, text, first, last, ...picture } = props;
  return (
    <div className="surface flex items-center gap-2 p-2.5">
      <Picture
        name={name}
        {...picture}
        className="w-20 flex-none rounded-field max-[24rem]:w-14 max-[22rem]:hidden"
      />
      <strong className={`min-w-0 flex-1 px-1.5 ${NAME} ${props.drawn ? '' : 'line-clamp-3'}`}>
        {name}
      </strong>
      <RoundButton
        icon="up"
        name={text.move_up(name)}
        aria-disabled={first}
        onClick={() => void moveWorkout(id, -1)}
      />
      <RoundButton
        icon="down"
        name={text.move_down(name)}
        aria-disabled={last}
        onClick={() => void moveWorkout(id, 1)}
      />
    </div>
  );
});
