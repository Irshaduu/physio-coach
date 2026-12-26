import { type ReactNode, useState } from 'react';
import { useParams } from 'react-router';
import type { Numbers as Amount } from '../api/types';
import { addReady, deleteWorkout, saveWorkout, useWorkout } from '../db';
import { Living } from '../figure/living';
import { SCENES } from '../figure/scenes';
import { BODY_PARTS, type Exercise, exerciseOf } from '../library';
import { exerciseName, useLanguage, useText } from '../text';
import { Button, ButtonLink, RoundButton } from '../ui/button';
import { Icon, type IconName } from '../ui/icon';
import { Back, Foot, Screen, Title, useBack } from '../ui/screen';
import { UndoMessage } from '../ui/undo-message';
import { Numbers } from './numbers';

/** One exercise of the library: the coach shows it, and what to know about it. */
export function ExerciseScreen() {
  const { id = '' } = useParams();
  const text = useText();
  const exercise = exerciseOf(id);
  if (exercise) return <OneExercise key={id} exercise={exercise} />;
  return (
    <Screen
      back
      title={text.tab_exercises}
      foot={<ButtonLink to="/exercises">{text.back}</ButtonLink>}
    >
      <p className="text-soft">{text.not_found}</p>
    </Screen>
  );
}

function OneExercise({ exercise }: { exercise: Exercise }) {
  const text = useText();
  const language = useLanguage();
  const scene = SCENES[exercise.slug];
  const part = BODY_PARTS.find(({ id }) => id === exercise.body_part);
  const ml = language === 'ml';
  const steps = ml && exercise.steps_ml.length ? exercise.steps_ml : exercise.steps;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-1 flex-col desk:max-w-6xl">
      <div className="flex flex-1 animate-in flex-col gap-4 px-5 pt-3 pb-6 desk:px-10 desk:pt-8 desk:pb-12">
        <Back />
        <div className="grid grid-cols-1 gap-x-10 gap-y-6 desk:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] desk:items-start">
          <div className="surface stage relative aspect-4/3 overflow-hidden desk:sticky desk:top-8">
            {scene && (
              <Living scene={scene} act="show" turnable={text.turn_picture} className="size-full" />
            )}
            <span className="pointer-events-none absolute right-3 bottom-3 grid size-10 place-items-center rounded-full bg-ground/55 text-ink">
              <Icon name="turn" />
            </span>
          </div>
          <div className="grid grid-cols-1 gap-5">
            <header>
              {part && (
                <p className="mb-1 font-medium text-green">{ml ? part.name_ml : part.name}</p>
              )}
              <Title className="desk:text-3xl">{exerciseName(exercise, language)}</Title>
              <p className="mt-1.5 text-soft">{text.also(exercise.also)}</p>
            </header>
            <HowMuch exercise={exercise} />
            <section>
              <h2 className="mb-3">{text.how_to}</h2>
              <ol className="grid gap-3.5">
                {steps.map((step, index) => (
                  <li key={step} className="flex gap-3.5">
                    <span
                      aria-hidden="true"
                      className="grid size-8 flex-none place-items-center rounded-full bg-raised font-semibold text-green"
                    >
                      {index + 1}
                    </span>
                    <span className="pt-0.5 text-pretty">{step}</span>
                  </li>
                ))}
              </ol>
            </section>
            <dl className="grid grid-cols-1 gap-3">
              <Fact icon="heart" colour="text-coral" name={text.feel}>
                {(ml && exercise.feel_ml) || exercise.feel}
              </Fact>
              <Fact icon="care" colour="text-amber" name={text.careful}>
                {(ml && exercise.careful_ml) || exercise.careful}
              </Fact>
              <Fact icon="need" colour="text-sky" name={text.needs}>
                {exercise.needs.map((need) => text.need[need]).join(', ') || text.need_nothing}
              </Fact>
            </dl>
            <p className="text-sm text-soft">{text.ask_first}</p>
          </div>
        </div>
      </div>
      <PlanButtons exercise={exercise} />
    </main>
  );
}

type FactProps = { icon: IconName; colour: string; name: string; children: ReactNode };

function Fact({ icon, colour, name, children }: FactProps) {
  return (
    <div className="surface flex gap-3.5 p-4">
      <span className={`pt-0.5 ${colour}`}>
        <Icon name={icon} />
      </span>
      <div>
        <dt className="font-medium">{name}</dt>
        <dd className="text-soft">{children}</dd>
      </div>
    </div>
  );
}

/** What somebody chose before it is in the plan. In the plan, a change is saved at once. */
const chosen = new Map<string, Amount>();

function HowMuch({ exercise }: { exercise: Exercise }) {
  const text = useText();
  const entry = useWorkout(exercise.id);
  const [amount, setAmount] = useState<Amount>(chosen.get(exercise.id) ?? exercise.suggested);
  if (entry === undefined) return null; // still reading
  const now = entry ?? amount;
  const change = (some: Partial<Amount>) => {
    const { reps, hold_seconds, rest_seconds, both_sides } = { ...now, ...some };
    const next = { reps, hold_seconds, rest_seconds, both_sides };
    if (entry) {
      const { id, name, description } = entry.workout;
      void saveWorkout({ id, name, description, ...next });
    } else {
      chosen.set(exercise.id, next);
      setAmount(next);
    }
  };
  return (
    <section>
      <h2 className="mb-3">{text.how_much}</h2>
      <Numbers amount={now} change={change} sided={exercise.sided} moves={!!exercise.moves} />
    </section>
  );
}

function PlanButtons({ exercise }: { exercise: Exercise }) {
  const text = useText();
  const goBack = useBack();
  const entry = useWorkout(exercise.id);
  if (entry === undefined) return null;
  return (
    <Foot>
      <UndoMessage />
      <div className="grid grid-cols-1 gap-2 desk:ml-auto desk:w-96">
        {entry ? (
          <div className="flex items-center gap-2.5">
            <ButtonLink look="second" to="/">
              <span className="text-green">
                <Icon name="done" />
              </span>
              {text.in_plan}
            </ButtonLink>
            <RoundButton
              icon="trash"
              name={text.take_off}
              onClick={() => void deleteWorkout(exercise.id)}
              className="size-13.5! text-coral"
            />
          </div>
        ) : (
          <Button
            onClick={() => {
              void addReady([exercise.id], chosen.get(exercise.id));
              goBack();
            }}
          >
            <Icon name="plus" />
            {text.add_to_plan}
          </Button>
        )}
      </div>
    </Foot>
  );
}
