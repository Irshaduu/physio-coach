import {
  useDeferredValue,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Link, useLocation, useNavigationType } from 'react-router';
import { useOpenSession } from '../coach';
import { deleteWorkout, type ListEntry, moveWorkout, useList } from '../db';
import { exerciseOf } from '../library';
import { nameOf, type Texts, useLanguage, useText } from '../text';
import { Button, SmallLink } from '../ui/button';
import { Icon, type IconName } from '../ui/icon';
import { Screen, useBack } from '../ui/screen';
import { UndoMessage } from '../ui/undo-message';
import { ContinueBar } from './continue-bar';
import { DeleteQuestion } from './delete-question';
import { addressOf, PlanPicture } from './plan-picture';

/** My exercises, in the order in which the coach goes through them, and all that can be changed. */
export function PlanScreen() {
  const text = useText();
  const language = useLanguage();
  const list = useList(true);
  const open = useOpenSession();
  const goBack = useBack();
  const { state } = useLocation();
  const moved = useStayUnderFinger();
  // A long plan: first what is in sight. On the way back all of it, or the place is not there yet.
  const rest = useDeferredValue(true, useNavigationType() === 'POP');
  const isEmpty = list?.length === 0;
  const leave = useEffectEvent(goBack);
  useEffect(() => {
    if (isEmpty) leave(); // Home says what to do next, and has Undo as well
  }, [isEmpty]);
  if (!list?.length) return <main className="flex-1" />; // still reading, or on the way
  return (
    <Screen
      back
      wide
      title={text.my_plan}
      side={
        <SmallLink
          to="/exercises"
          state={state?.home && { home: state.home + 1 }}
          aria-label={text.add_exercise}
          className="text-green"
        >
          <Icon name="plus" size={16} />
          {text.add}
        </SmallLink>
      }
      foot={
        // On a computer, too, the cards fade away behind it.
        <div className="grid grid-cols-1 gap-2 desk:-mx-10 desk:-mb-8 desk:justify-items-end desk:bg-linear-to-t desk:from-ground desk:from-65% desk:to-transparent desk:px-10 desk:pt-10 desk:pb-8 desk:*:w-96">
          <UndoMessage />
          {open ? <ContinueBar open={open} /> : <Button onClick={goBack}>{text.close}</Button>}
        </div>
      }
    >
      <ol className="grid grid-cols-1 gap-2.5">
        {(rest ? list : list.slice(0, 6)).map((entry, index) => (
          <PlanCard
            key={entry.workout.id}
            entry={entry}
            name={nameOf(entry.workout, language)}
            text={text}
            isFirst={index === 0}
            isLast={index === list.length - 1}
            onMove={(card, by) => {
              moved(card);
              void moveWorkout(entry.workout.id, by);
            }}
          />
        ))}
      </ol>
    </Screen>
  );
}

/**
 * The page goes along when a card changes its place. So its button stays under the finger, and three
 * taps on "Up" move the same exercise three times.
 */
function useStayUnderFinger(): (card: HTMLElement) => void {
  const moving = useRef<{ card: HTMLElement; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!moving.current) return;
    const { card, top } = moving.current;
    const by = card.getBoundingClientRect().top - top;
    if (!by) return; // the plan is saved first, and comes back in its new order
    moving.current = null;
    window.scrollBy(0, by);
  });
  return (card) => {
    moving.current = { card, top: card.getBoundingClientRect().top };
  };
}

type PlanCardProps = {
  entry: ListEntry;
  name: string;
  text: Texts;
  isFirst: boolean;
  isLast: boolean;
  onMove: (card: HTMLElement, by: 1 | -1) => void;
};

/** A name that somebody typed can be long, so it is shortened. Those of the library never are. */
function PlanCard({ entry, name, text, isFirst, isLast, onMove }: PlanCardProps) {
  const card = useRef<HTMLLIElement>(null);
  const [asks, setAsks] = useState(false); // whether to delete
  const { workout } = entry;
  const remove = () => void deleteWorkout(workout.id);
  const move = (by: 1 | -1) => () => card.current && onMove(card.current, by);
  return (
    <li
      ref={card}
      id={workout.id}
      className="surface grid grid-cols-1 gap-2.5 p-2.5 desk:flex desk:items-center desk:gap-6 desk:pr-4"
    >
      <Link
        to={addressOf(workout)}
        className="flex min-w-0 flex-1 items-center gap-3.5 rounded-field"
      >
        <PlanPicture entry={entry} className="w-26 flex-none rounded-field max-[22rem]:w-20" />
        <span className="min-w-0 flex-1">
          <strong
            className={`text-lg leading-snug font-medium wrap-anywhere max-[22rem]:text-base ${workout.mine ? 'line-clamp-3' : 'block'}`}
          >
            {name}
          </strong>{' '}
          <span className="mt-0.5 block text-sm leading-snug text-soft">
            {text.numbers({ ...entry, moves: exerciseOf(workout.id)?.moves })}
          </span>
        </span>
        <span className="text-soft">
          <Icon name="next" size={20} />
        </span>
      </Link>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(5rem,1fr))] gap-2 desk:w-[26rem] desk:flex-none">
        <CardButton icon="up" word={text.up} of={name} isOff={isFirst} quick onClick={move(-1)} />
        <CardButton icon="down" word={text.down} of={name} isOff={isLast} quick onClick={move(1)} />
        <CardButton
          icon="trash"
          word={workout.mine ? text.delete : text.take_out}
          of={name}
          className="text-coral"
          onClick={() => (workout.mine ? setAsks(true) : remove())}
        />
      </div>
      {asks && (
        <DeleteQuestion
          name={name}
          onNo={() => setAsks(false)}
          onYes={() => {
            setAsks(false);
            remove();
          }}
        />
      )}
    </li>
  );
}

type CardButtonProps = {
  icon: IconName;
  word: string;
  /** The exercise, for screen readers. */
  of: string;
  isOff?: boolean;
  /** It may be tapped as quickly as somebody likes. */
  quick?: boolean;
  onClick: () => void;
  className?: string;
};

function CardButton(props: CardButtonProps) {
  const { icon, word, of, isOff, quick, onClick, className = '' } = props;
  return (
    <button
      type="button"
      data-quick={quick}
      aria-label={`${word}: ${of}`}
      aria-disabled={isOff}
      onClick={() => isOff || onClick()}
      className={`flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-field bg-raised px-1 leading-tight font-medium wrap-anywhere transition-transform duration-200 ease-out active:scale-95 aria-disabled:opacity-35 max-[24rem]:px-0.5 max-[24rem]:text-sm ${className}`}
    >
      <span className="max-[28rem]:hidden">
        <Icon name={icon} size={18} />
      </span>
      {word}
    </button>
  );
}
