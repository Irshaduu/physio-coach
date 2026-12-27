import { staticAddress } from '../db';
import { type ExerciseSet, exercisesOf, picturePath } from '../library';
import type { Language, Texts } from '../text';
import { Icon } from '../ui/icon';
import { Picture } from '../ui/stage';
import { addToPlan } from './chosen';

type SetsProps = {
  sets: ExerciseSet[];
  mine: Set<string>;
  text: Texts;
  language: Language;
};

/** Exercises that go well together: one tap, and the plan is ready. */
export function ExerciseSets({ sets, mine, text, language }: SetsProps) {
  if (!sets.length) return null;
  return (
    <section>
      <h2 className="mb-3">{text.ready_sets}</h2>
      <ul className="no-bar relative -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 desk:mx-0 desk:grid desk:grid-cols-2 desk:gap-4 desk:overflow-visible desk:px-0 broad:grid-cols-3">
        {sets.map((set) => (
          <li key={set.id} className="w-[min(18.5rem,82vw)] flex-none snap-start desk:w-auto">
            <SetCard set={set} mine={mine} text={text} language={language} />
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-soft">{text.ask_first}</p>
    </section>
  );
}

const SHOWN = 3; // pictures: a large one and two beside it

function SetCard({ set, mine, text, language }: Omit<SetsProps, 'sets'> & { set: ExerciseSet }) {
  const exercises = exercisesOf(set);
  const missing = exercises.filter(({ id }) => !mine.has(id));
  const ml = language === 'ml';
  const name = ml ? set.name_ml || set.name : set.name;
  return (
    <div className="surface flex h-full flex-col overflow-hidden">
      <div className="grid grid-cols-3 gap-0.5">
        {exercises.slice(0, SHOWN).map((exercise, index) => (
          <Picture
            key={exercise.id}
            name={exercise.name}
            photo={staticAddress(picturePath(exercise))}
            drawn
            className={index ? '' : 'col-span-2 row-span-2'}
          >
            {index === SHOWN - 1 && exercises.length > SHOWN && (
              <span className="absolute inset-0 grid place-items-center bg-ground/70 text-xl font-semibold">
                +{exercises.length - SHOWN}
              </span>
            )}
          </Picture>
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex-1">
          <h3 className="text-lg leading-snug font-medium">{name}</h3>
          <p className="text-sm text-soft">{ml ? set.note_ml || set.note : set.note}</p>
        </div>
        <button
          type="button"
          aria-disabled={!missing.length}
          onClick={() => addToPlan(missing.map(({ id }) => id))}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-raised px-4 font-medium text-green outline outline-line -outline-offset-1 transition-transform duration-200 ease-out active:scale-[.97] aria-disabled:text-soft"
        >
          <Icon name={missing.length ? 'plus' : 'done'} size={18} />
          {!missing.length
            ? text.set_added
            : missing.length < exercises.length
              ? text.add_more(missing.length)
              : text.add_set(exercises.length)}
          <span className="sr-only">: {name}</span>
        </button>
      </div>
    </div>
  );
}
