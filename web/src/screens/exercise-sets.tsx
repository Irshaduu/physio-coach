import { useEffect, useEffectEvent, useState } from 'react';
import { staticAddress } from '../db';
import { type ExerciseSet, exercisesOf, picturePath } from '../library';
import { type Language, nameOf, type Texts } from '../text';
import { Icon } from '../ui/icon';
import { Picture } from '../ui/stage';
import { addToPlan } from './chosen';
import { useGoHome } from './go-home';

type SetsProps = {
  sets: ExerciseSet[];
  mine: Set<string>;
  text: Texts;
  language: Language;
};

/** Exercises that go well together. */
export function ExerciseSets({ sets, mine, text, language }: SetsProps) {
  if (!sets.length) return null;
  return (
    <section>
      <h2>{text.ready_sets}</h2>
      {/* Above the sets: it has to be seen before somebody takes one. */}
      <p className="mt-1 mb-3 leading-snug text-soft">{text.ask_first}</p>
      <ul className="grid grid-cols-1 gap-3 desk:grid-cols-2 desk:gap-4 broad:grid-cols-3">
        {sets.map((set) => (
          <li key={set.id} className="min-w-0">
            <SetCard set={set} mine={mine} text={text} language={language} />
          </li>
        ))}
      </ul>
    </section>
  );
}

const SHOWN = 3; // pictures: on a phone in one row, so that two sets are in sight; else one is large

function SetCard({ set, mine, text, language }: Omit<SetsProps, 'sets'> & { set: ExerciseSet }) {
  const exercises = exercisesOf(set);
  const missing = exercises.filter(({ id }) => !mine.has(id));
  const goHome = useGoHome({ stays: true });
  const [taken, setTaken] = useState(false);
  const ml = language === 'ml';
  const name = nameOf(set, language);
  /** One tap: the exercises are in the plan, and Home is there with Start. */
  const take = () => {
    if (!missing.length) return;
    setTaken(true);
    // On a full phone it stays here, and the app says why.
    addToPlan(missing.map(({ id }) => id)).catch(() => setTaken(false));
  };
  // Not a moment earlier, or Home would still be empty when it opens. And only once.
  const isThere = taken && !missing.length;
  const leave = useEffectEvent(goHome);
  useEffect(() => {
    if (isThere) leave();
  }, [isThere]);
  return (
    <div className="surface flex h-full flex-col overflow-hidden">
      <div className="grid grid-cols-3 gap-0.5">
        {exercises.slice(0, SHOWN).map((exercise, index) => (
          <Picture
            key={exercise.id}
            name={exercise.name}
            photo={staticAddress(picturePath(exercise))}
            drawn
            className={index ? '' : 'desk:col-span-2 desk:row-span-2'}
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
          onClick={take}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-raised px-4 py-1.5 leading-snug font-medium text-green outline outline-line -outline-offset-1 transition-transform duration-200 ease-out active:scale-[.97] aria-disabled:text-soft"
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
