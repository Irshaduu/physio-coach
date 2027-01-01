import { type PointerEvent, useState } from 'react';
import { Link } from 'react-router';
import { deleteWorkout, staticAddress } from '../db';
import { Living } from '../figure/living';
import { SCENES } from '../figure/scenes';
import { type Exercise, picturePath } from '../library';
import { type Language, nameOf, type Texts, useLanguage, useText } from '../text';
import { Icon } from '../ui/icon';
import { Picture } from '../ui/stage';
import { addToPlan } from './chosen';

type ExerciseCardProps = {
  exercise: Exercise;
  added: boolean;
  text: Texts;
  language: Language;
};

/** An exercise of the library. The round button puts it into the plan, the rest opens it. */
function ExerciseCard({ exercise, added, text, language }: ExerciseCardProps) {
  const name = nameOf(exercise, language);
  // With a mouse, a look is enough to see how it goes: the coach moves while it is over the card.
  const [moving, setMoving] = useState(false);
  const scene = moving && SCENES[exercise.slug];
  const over = (event: PointerEvent) => setMoving(event.pointerType === 'mouse');
  return (
    <div
      onPointerEnter={over}
      onPointerLeave={() => setMoving(false)}
      className="surface relative h-full overflow-hidden transition-transform duration-200 ease-out active:scale-[.985]"
    >
      <Link to={`/exercises/${exercise.id}`} className="block h-full rounded-card">
        <Picture name={name} photo={staticAddress(picturePath(exercise))} drawn className="w-full">
          {scene && <Living scene={scene} act="show" className="stage absolute inset-0" />}
        </Picture>
        <span className="block p-3.5 pt-3 pb-4 max-[24rem]:px-2.5 max-[22rem]:px-2">
          <strong className="block leading-snug font-medium wrap-anywhere max-[22rem]:text-sm">
            {name}
          </strong>{' '}
          <span className="mt-1 block text-sm leading-snug text-soft">
            {text.numbers({ ...exercise.suggested, moves: exercise.moves })}
          </span>
        </span>
      </Link>
      <button
        type="button"
        aria-label={added ? text.added_name(name) : text.add_name(name)}
        aria-pressed={added}
        onClick={() => void (added ? deleteWorkout(exercise.id) : addToPlan([exercise.id]))}
        className="absolute top-1 right-1 grid size-12 place-items-center rounded-full"
      >
        <span
          className={`grid size-9 place-items-center rounded-full transition-transform duration-200 ease-out active:scale-90 ${added ? 'animate-pop bg-go text-on-go' : 'bg-ground/75 text-ink outline outline-line'}`}
        >
          <Icon name={added ? 'done' : 'plus'} size={20} />
        </span>
      </button>
    </div>
  );
}

const SAMPLE = 6; // in sight before somebody asks for all: two rows. On a phone the last two are hidden

type CardsProps = {
  exercises: Exercise[];
  /** The ids of those in the plan. */
  mine: Set<string>;
  /** Only the first ones. */
  sample?: boolean;
  /** In one row that slides to the side. */
  row?: boolean;
};

export function Cards({ exercises, mine, sample, row }: CardsProps) {
  const text = useText();
  const language = useLanguage();
  return (
    <ul
      className={
        row
          ? 'no-bar -mx-5 flex snap-x scroll-px-5 gap-2.5 overflow-x-auto px-5 pb-1'
          : 'grid grid-cols-2 gap-3 max-[18rem]:grid-cols-1 desk:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] desk:gap-4'
      }
    >
      {(sample ? exercises.slice(0, SAMPLE) : exercises).map((exercise) => (
        <li
          key={exercise.id}
          className={`${sample ? 'pocket:nth-[n+5]:hidden' : ''} ${row ? 'w-38 flex-none snap-start' : ''}`}
        >
          <ExerciseCard
            exercise={exercise}
            added={mine.has(exercise.id)}
            text={text}
            language={language}
          />
        </li>
      ))}
    </ul>
  );
}
