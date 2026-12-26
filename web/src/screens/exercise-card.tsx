import { Link } from 'react-router';
import { addReady, deleteWorkout, staticAddress } from '../db';
import { type Exercise, picturePath } from '../library';
import { exerciseName, type Language, type Texts } from '../text';
import { Icon } from '../ui/icon';
import { Picture } from '../ui/stage';

type ExerciseCardProps = {
  exercise: Exercise;
  added: boolean;
  text: Texts;
  language: Language;
};

/** An exercise of the library. The round button puts it into the plan, the rest opens it. */
export function ExerciseCard({ exercise, added, text, language }: ExerciseCardProps) {
  const name = exerciseName(exercise, language);
  return (
    <div className="surface relative h-full overflow-hidden transition-transform duration-200 ease-out active:scale-[.985]">
      <Link to={`/exercises/${exercise.id}`} className="block h-full rounded-card">
        <Picture
          name={name}
          photo={staticAddress(picturePath(exercise))}
          drawn
          className="w-full"
        />
        <span className="block p-3.5 pt-3 pb-4">
          <strong className="line-clamp-3 leading-snug font-medium wrap-anywhere">{name}</strong>{' '}
          <span className="mt-1 block text-sm leading-snug text-soft">
            {text.numbers({ ...exercise.suggested, moves: exercise.moves })}
          </span>
        </span>
      </Link>
      <button
        type="button"
        aria-label={added ? text.added_name(name) : text.add_name(name)}
        aria-pressed={added}
        onClick={() => void (added ? deleteWorkout(exercise.id) : addReady([exercise.id]))}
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
