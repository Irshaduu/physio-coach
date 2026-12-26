import { memo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { continueSession, startSession, useListMinutes, useOpenSession } from '../coach';
import { type ListEntry, moveWorkout, useList } from '../db';
import { type Texts, useLanguage, useText, workoutName } from '../text';
import { Button, ButtonLink } from '../ui/button';
import { Icon } from '../ui/icon';
import { PhotoTile } from '../ui/photo-tile';
import { Screen } from '../ui/screen';
import { UndoMessage } from '../ui/undo-message';
import { FirstTime } from './first-time';

export function WorkoutsScreen() {
  const text = useText();
  const language = useLanguage();
  const list = useList();
  const open = useOpenSession();
  const minutes = useListMinutes();
  const [ordering, setOrdering] = useState(false);

  if (!list) return <main className="flex-1" />; // still reading: not the first-time screen yet
  if (!list.length && !open) return <FirstTime />;

  const order = ordering && list.length > 1;
  return (
    <Screen
      tabbed
      title={text.title_workouts}
      foot={
        <>
          <UndoMessage />
          <StartButtons open={open} canStart={list.length > 0} />
        </>
      }
    >
      <div className="-mt-3 flex flex-wrap items-center justify-between gap-x-3">
        <p className="text-soft">{text.list_length(list.length, minutes)}</p>
        {list.length > 1 && (
          <button
            type="button"
            onClick={() => setOrdering(!order)}
            className="min-h-12 min-w-12 text-right font-semibold text-soft underline underline-offset-4"
          >
            {order ? text.order_done : text.change_order}
          </button>
        )}
      </div>
      <ul className="grid grid-cols-1 gap-3">
        {list.map((entry, index) => (
          <li key={entry.workout.id}>
            {order ? (
              <OrderCard
                id={entry.workout.id}
                name={workoutName(entry.workout, language)}
                photo={entry.photo}
                text={text}
                first={index === 0}
                last={index === list.length - 1}
              />
            ) : (
              <WorkoutCard entry={entry} name={workoutName(entry.workout, language)} text={text} />
            )}
          </li>
        ))}
      </ul>
      {!order && (
        <ButtonLink look="second" to="/new" className="border-dash border-dashed">
          <Icon name="plus" size={20} />
          {text.add_workout}
        </ButtonLink>
      )}
    </Screen>
  );
}

const CARD = 'flex min-h-21 w-full items-center rounded-card bg-card p-2.5';

// The cards get their texts from the list: asking for the language a hundred times is slow.
type WorkoutCardProps = { entry: ListEntry; name: string; text: Texts };

function WorkoutCard({ entry, name, text }: WorkoutCardProps) {
  return (
    <Link to={`/workouts/${entry.workout.id}`} className={`${CARD} gap-3.5`}>
      <PhotoTile name={name} photo={entry.photo} />
      <span className="min-w-0 flex-1">
        <strong className="line-clamp-2 text-lg leading-snug wrap-anywhere">{name}</strong>{' '}
        <span className="block text-soft">{text.numbers(entry.reps, entry.hold_seconds)}</span>
      </span>
      <Icon name="next" size={20} />
    </Link>
  );
}

type OrderCardProps = {
  id: string;
  name: string;
  photo: string | null;
  text: Texts;
  first: boolean;
  last: boolean;
};

/** A move changes only the cards that move. */
const OrderCard = memo(function OrderCard(props: OrderCardProps) {
  const { id, name, photo, text, first, last } = props;
  const arrow = 'grid h-14 w-12 flex-none place-items-center text-green aria-disabled:opacity-25';
  return (
    <div className={CARD}>
      <PhotoTile name={name} photo={photo} />
      <strong className="mx-2 line-clamp-3 min-w-0 flex-1 text-lg leading-snug wrap-anywhere">
        {name}
      </strong>
      <button
        type="button"
        aria-label={text.move_up(name)}
        aria-disabled={first}
        onClick={() => void moveWorkout(id, -1)}
        className={arrow}
      >
        <Icon name="up" size={24} />
      </button>
      <button
        type="button"
        aria-label={text.move_down(name)}
        aria-disabled={last}
        onClick={() => void moveWorkout(id, 1)}
        className={arrow}
      >
        <Icon name="down" size={24} />
      </button>
    </div>
  );
});

type OpenSession = ReturnType<typeof useOpenSession>;

function StartButtons({ open, canStart }: { open: OpenSession; canStart: boolean }) {
  const text = useText();
  const navigate = useNavigate();
  // The voice has to start inside the tap, so nothing comes before these calls.
  const start = () => {
    startSession();
    navigate('/go');
  };
  if (!open) {
    return (
      <Button onClick={start}>
        <Icon name="play" size={20} />
        {text.start}
      </Button>
    );
  }
  return (
    <>
      <Button
        onClick={() => {
          continueSession();
          navigate('/go');
        }}
      >
        <Icon name="play" size={20} />
        <span className="min-w-0">
          {text.continue}{' '}
          <span className="flex justify-center gap-2 text-base font-semibold">
            <span className="truncate">{open.name}</span>{' '}
            <span className="flex-none">{text.done_of(open.done, open.target)}</span>
          </span>
        </span>
      </Button>
      {canStart && (
        <Button look="text" onClick={start}>
          {text.start_again}
        </Button>
      )}
    </>
  );
}
