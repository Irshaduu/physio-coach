import { type ReactNode, useState } from 'react';
import { useParams } from 'react-router';
import type { Numbers as Amount } from '../api/types';
import { deleteWorkout, type ListEntry, saveWorkout, useWorkout } from '../db';
import { Living } from '../figure/living';
import { SCENES } from '../figure/scenes';
import { BODY_PARTS, type Exercise, exerciseOf, type Moves } from '../library';
import { type Language, nameOf, useLanguage, useText } from '../text';
import { Button, ButtonLink, RoundButton } from '../ui/button';
import { Icon, type IconName } from '../ui/icon';
import { Back, InnerFoot, Screen, Title, useBack } from '../ui/screen';
import { UndoMessage } from '../ui/undo-message';
import { Words } from '../ui/words';
import { addToPlan, chosen } from './chosen';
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
  const entry = useWorkout(exercise.id);
  const amount = useAmount(exercise, entry);
  const scene = SCENES[exercise.slug];
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 animate-in flex-col gap-4 px-5 pt-3 desk:max-w-6xl desk:px-10 desk:pt-8">
      <Back />
      {/* On a computer: the coach and the numbers on one side, all there is to read on the other. */}
      <div className="flex flex-1 flex-col gap-6 desk:grid desk:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] desk:grid-rows-[auto_auto_1fr] desk:items-start desk:gap-x-10">
        <div className="surface stage relative aspect-4/3 w-full overflow-hidden desk:max-h-[max(15rem,calc(100dvh-31.5rem))]">
          {scene && (
            <Living
              scene={scene}
              act="show"
              turnName={text.turn_picture}
              className="absolute inset-0"
            />
          )}
          <span className="pointer-events-none absolute right-3 bottom-3 grid size-10 place-items-center rounded-full bg-ground/55 text-ink">
            <Icon name="turn" />
          </span>
        </div>
        <div className="grid grid-cols-1 gap-6 desk:col-start-2 desk:row-span-3 desk:row-start-1 desk:pb-12">
          <Names exercise={exercise} language={language} />
          {amount && <Short amount={amount.now} moves={exercise.moves} />}
          <Steps exercise={exercise} ml={language === 'ml'} />
          <Facts exercise={exercise} ml={language === 'ml'} />
        </div>
        {amount && (
          <section id={HOW_MUCH} className="scroll-mt-6">
            <h2 tabIndex={-1} className="mb-3 outline-none">
              {text.how_much}
            </h2>
            <Numbers
              amount={amount.now}
              change={amount.change}
              sided={exercise.sided}
              moves={!!exercise.moves}
            />
          </section>
        )}
        {entry !== undefined && <PlanButtons exercise={exercise} entry={entry} />}
      </div>
    </main>
  );
}

function Names({ exercise, language }: { exercise: Exercise; language: Language }) {
  const text = useText();
  const part = BODY_PARTS.find(({ id }) => id === exercise.body_part);
  return (
    <header>
      {part && <p className="mb-1 font-medium text-green">{nameOf(part, language)}</p>}
      <Title className="desk:text-3xl">{nameOf(exercise, language)}</Title>
      <p className="mt-1.5 text-soft">
        <Words>{text.also(exercise.also)}</Words>
      </p>
    </header>
  );
}

const HOW_MUCH = 'how-much';

/** The numbers in one line. On a phone they are far below, and a tap leads there. */
function Short({ amount, moves }: { amount: Amount; moves?: Moves }) {
  const text = useText();
  return (
    <button
      type="button"
      onClick={() => {
        const place = document.getElementById(HOW_MUCH);
        place?.scrollIntoView({ block: 'center' });
        place?.querySelector('h2')?.focus({ preventScroll: true });
      }}
      className="-mt-1.5 flex min-h-12 items-center gap-3 self-start justify-self-start rounded-full bg-raised py-2 pr-3.5 pl-4.5 text-left font-medium outline outline-line -outline-offset-1 desk:hidden"
    >
      {text.numbers({ ...amount, moves })}
      <span className="text-green">
        <Icon name="edit" size={20} />
      </span>
      <span className="sr-only">: {text.change}</span>
    </button>
  );
}

function Steps({ exercise, ml }: { exercise: Exercise; ml: boolean }) {
  const text = useText();
  const steps = ml && exercise.steps_ml.length ? exercise.steps_ml : exercise.steps;
  return (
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
            <span className="pt-0.5">{step}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Facts({ exercise, ml }: { exercise: Exercise; ml: boolean }) {
  const text = useText();
  return (
    <div>
      <dl className="grid grid-cols-1 gap-3">
        <Fact icon="care" colour="text-amber" name={text.careful}>
          {(ml && exercise.careful_ml) || exercise.careful}
        </Fact>
        <Fact icon="heart" colour="text-coral" name={text.feel}>
          {(ml && exercise.feel_ml) || exercise.feel}
        </Fact>
        <Fact icon="need" colour="text-sky" name={text.needs}>
          {exercise.needs.map((need) => text.need[need]).join(', ') || text.need_nothing}
        </Fact>
      </dl>
      <p className="mt-3 text-soft">{text.ask_first}</p>
    </div>
  );
}

type FactProps = { icon: IconName; colour: string; name: string; children: ReactNode };

function Fact({ icon, colour, name, children }: FactProps) {
  return (
    <div className="surface relative py-4 pr-4 pl-13">
      <dt className="font-medium">
        <span className={`absolute top-4.5 left-4 ${colour}`}>
          <Icon name={icon} />
        </span>
        {name}
      </dt>
      <dd className="text-soft first-letter:uppercase">{children}</dd>
    </div>
  );
}

const numbersOf = ({ reps, hold_seconds, rest_seconds, both_sides }: Amount): Amount => ({
  reps,
  hold_seconds,
  rest_seconds,
  both_sides,
});

/** The numbers of an exercise, and how to change them. Undefined while they are read. */
function useAmount(exercise: Exercise, entry: ListEntry | null | undefined) {
  const [amount, setAmount] = useState<Amount | null>(null); // since this screen is open
  const [there, setThere] = useState(false);
  if (there !== !!entry) {
    setThere(!!entry);
    if (entry) setAmount(null); // it is back in the plan, with the numbers that it had
  }
  if (entry === undefined) return;
  const now = amount ?? entry ?? chosen.get(exercise.id) ?? exercise.suggested;
  const change = (some: Partial<Amount>) => {
    const next = { ...numbersOf(now), ...some };
    chosen.set(exercise.id, next);
    setAmount(next); // at once: a slow phone saves later, and the next tap counts on from here
    if (!entry) return;
    const { id, name, description } = entry.workout;
    void saveWorkout({ id, name, description, ...next });
  };
  return { now, change };
}

function PlanButtons({ exercise, entry }: { exercise: Exercise; entry: ListEntry | null }) {
  const text = useText();
  const goBack = useBack();
  return (
    <InnerFoot>
      <UndoMessage />
      {entry ? (
        <div className="flex items-center gap-2.5">
          <Button look="second" onClick={goBack}>
            <span className="text-green">
              <Icon name="done" />
            </span>
            {text.in_plan}
          </Button>
          <RoundButton
            icon="trash"
            name={text.take_off}
            onClick={() => {
              chosen.set(exercise.id, numbersOf(entry));
              void deleteWorkout(exercise.id);
            }}
            className="size-13.5! text-coral"
          />
        </div>
      ) : (
        <Button
          onClick={() => {
            void addToPlan([exercise.id]);
            goBack();
          }}
        >
          <Icon name="plus" />
          {text.add_to_plan}
        </Button>
      )}
    </InnerFoot>
  );
}
