import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router';
import { useOpenSession } from '../coach';
import { type ListEntry, useHasSessions, useList, useUndo } from '../db';
import { BODY_PARTS, type BodyPart, EXERCISES, type Exercise, SETS } from '../library';
import { nameOf, useLanguage, useText } from '../text';
import { Button } from '../ui/button';
import { FIELD } from '../ui/field';
import { Icon } from '../ui/icon';
import { Screen } from '../ui/screen';
import { UndoMessage } from '../ui/undo-message';
import { useLeave } from '../ui/use-leave';
import { BodyMap } from './body-map';
import { ExerciseCard } from './exercise-card';
import { ExerciseSets } from './exercise-sets';
import { find, partsFor } from './find-exercise';
import { useGoHome } from './go-home';

const GRID =
  'grid grid-cols-2 gap-3 max-[18rem]:grid-cols-1 desk:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] desk:gap-4';
const SAMPLE = 6; // of every part, while none is chosen; on a phone four

/** What somebody has typed, and where: on the map, or on the page of one part of the body. */
type Typed = { words: string; part: string | null };
const NOTHING: Typed = { words: '', part: null };
let lastTyped = NOTHING;
let lastPlan: string | undefined;

/**
 * True when the plan has changed since somebody came here, also after a look at one exercise. Then
 * there is a button that says OK.
 */
function useChanged(list: ListEntry[] | undefined, isBack: boolean): boolean {
  const plan = list?.map(({ workout }) => workout.id).join();
  const [first, setFirst] = useState(isBack ? lastPlan : plan);
  if (first === undefined && plan !== undefined) setFirst(plan);
  useEffect(() => {
    lastPlan = first;
  }, [first]);
  return first !== undefined && plan !== undefined && plan !== first;
}

export function ExercisesScreen() {
  const text = useText();
  const list = useList();
  const gone = useUndo();
  const goHome = useGoHome({ stays: true });
  const isBack = useNavigationType() === 'POP';
  const isChanged = useChanged(list, isBack);
  // Somebody new has to find the way to Start. While a session waits, a bar leads back to it.
  const isNew = useHasSessions() === false;
  const waits = useOpenSession();
  const count = !waits && (isNew || isChanged) ? (list?.length ?? 0) : 0;
  const mine = useMemo(() => new Set(list?.map(({ workout }) => workout.id)), [list]);
  const [params, setParams] = useSearchParams();
  const part = params.get('part');
  const chosen = BODY_PARTS.find(({ id }) => id === part) ?? null;
  // On the way back from an exercise the words are still there, and from a part to the map not.
  const [all, setAll] = useState(isBack ? lastTyped : NOTHING);
  useEffect(() => {
    lastTyped = all;
  }, [all]);
  const typed = all.part === part ? all.words : '';
  const words = useDeferredValue(typed.trim());
  const { state } = useLocation();
  const leave = useLeave();
  /** The first part is a step of its own, so that the phone's back key brings the map back. */
  const choose = (part: string | null) => {
    setAll(NOTHING);
    if (!part && state?.map) leave(-1);
    else if (part && !chosen) {
      setParams({ part }, { state: { map: true, home: state?.home && state.home + 1 } });
    } else setParams(part ? { part } : {}, { replace: true, state });
  };

  let shown = <EveryPart mine={mine} onChoose={choose} />;
  if (words) shown = <Found words={words} mine={mine} />;
  else if (chosen) shown = <OnePart part={chosen} mine={mine} />;
  return (
    <Screen
      tabbed
      wide
      title={text.tab_exercises}
      clear={!gone && !count}
      foot={
        <>
          <UndoMessage />
          {count > 0 && (
            <div className="animate-in desk:ml-auto desk:w-80">
              <Button onClick={goHome}>{text.ok_exercises(count)}</Button>
            </div>
          )}
        </>
      }
      side={
        <Link
          to="/new"
          aria-label={text.welcome_own}
          className="flex min-h-12 flex-none items-center gap-2 rounded-full bg-raised px-4 font-medium outline outline-line -outline-offset-1"
        >
          <Icon name="plus" size={18} />
          {text.own_short}
        </Link>
      }
    >
      <div className="grid grid-cols-1 gap-6 desk:grid-cols-[21rem_minmax(0,1fr)] desk:items-start desk:gap-8">
        <div className="grid min-w-0 grid-cols-1 gap-4 desk:sticky desk:top-10">
          <SearchField typed={typed} onType={(words) => setAll({ words, part })} />
          <div className={words || chosen ? 'hidden desk:block' : ''}>
            <BodyMap chosen={chosen?.id ?? null} onChoose={choose} />
          </div>
          {!words && chosen && <PartChips chosen={chosen.id} onChoose={choose} />}
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-8">{shown}</div>
      </div>
    </Screen>
  );
}

function SearchField({ typed, onType }: { typed: string; onType: (words: string) => void }) {
  const text = useText();
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-soft">
        <Icon name="search" />
      </span>
      <input
        type="search"
        aria-label={text.search}
        value={typed}
        placeholder={text.search_example}
        enterKeyHint="search"
        autoComplete="off"
        onChange={(event) => onType(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        className={`${FIELD} rounded-full! pl-12`}
      />
    </div>
  );
}

/** On a phone the map makes room for the exercises, and the parts stay one tap away. */
function PartChips({
  chosen,
  onChoose,
}: {
  chosen: string;
  onChoose: (part: string | null) => void;
}) {
  const text = useText();
  const language = useLanguage();
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Not scrollIntoView: that would move the whole page as well.
    const now = row.current?.querySelector<HTMLElement>(`[data-part="${chosen}"]`);
    if (!row.current || !now) return;
    row.current.scrollLeft = now.offsetLeft - (row.current.clientWidth - now.offsetWidth) / 2;
  }, [chosen]);
  const chip =
    'min-h-12 flex-none snap-start rounded-full bg-raised px-4 font-medium outline outline-line -outline-offset-1 aria-pressed:bg-go aria-pressed:text-on-go';
  return (
    <div
      ref={row}
      className="no-bar relative -mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 py-0.5 desk:hidden"
    >
      <button type="button" aria-pressed={false} onClick={() => onChoose(null)} className={chip}>
        {text.all_parts}
      </button>
      {BODY_PARTS.map((part) => (
        <button
          key={part.id}
          type="button"
          data-part={part.id}
          aria-pressed={part.id === chosen}
          onClick={() => onChoose(part.id)}
          className={chip}
        >
          {nameOf(part, language)}
        </button>
      ))}
    </div>
  );
}

type CardsProps = { exercises: Exercise[]; mine: Set<string>; sample?: boolean };

function Cards({ exercises, mine, sample }: CardsProps) {
  const text = useText();
  const language = useLanguage();
  return (
    <ul className={GRID}>
      {exercises.map((exercise) => (
        <li key={exercise.id} className={sample ? 'pocket:nth-[n+5]:hidden' : ''}>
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

function OnePart({ part, mine }: { part: BodyPart; mine: Set<string> }) {
  const text = useText();
  const language = useLanguage();
  const exercises = EXERCISES.filter(({ body_part }) => body_part === part.id);
  const sets = SETS.filter(({ body_part }) => body_part === part.id);
  return (
    <>
      <ExerciseSets sets={sets} mine={mine} text={text} language={language} />
      <section>
        <h2 className="mb-3">
          {nameOf(part, language)} <span className="font-normal text-soft">{exercises.length}</span>
        </h2>
        <Cards exercises={exercises} mine={mine} />
      </section>
      <OwnExercise />
    </>
  );
}

function EveryPart({ mine, onChoose }: { mine: Set<string>; onChoose: (part: string) => void }) {
  const text = useText();
  const language = useLanguage();
  // First what is in sight. On the way back everything at once, or the place would not be there yet.
  const rest = useDeferredValue(true, useNavigationType() === 'POP');
  return (
    <>
      {(rest ? BODY_PARTS : BODY_PARTS.slice(0, 2)).map((part) => {
        const exercises = EXERCISES.filter(({ body_part }) => body_part === part.id);
        return (
          <section key={part.id}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3">
              <h2>{nameOf(part, language)}</h2>
              <button
                type="button"
                onClick={() => onChoose(part.id)}
                className="-mr-3 min-h-12 rounded-full px-3 text-right font-medium text-green"
              >
                {text.see_all(exercises.length)}
              </button>
            </div>
            <Cards exercises={exercises.slice(0, SAMPLE)} mine={mine} sample />
          </section>
        );
      })}
      <OwnExercise />
    </>
  );
}

function Found({ words, mine }: { words: string; mine: Set<string> }) {
  const text = useText();
  const language = useLanguage();
  const found = useMemo(() => find(words, language), [words, language]);
  const parts = partsFor(words, language);
  const sets = SETS.filter(({ body_part }) => parts.includes(body_part));
  return (
    <>
      <ExerciseSets sets={sets} mine={mine} text={text} language={language} />
      <section>
        <p role="status" className="mb-3 text-soft">
          {found.length ? text.exercises_count(found.length) : text.search_none}
        </p>
        <Cards exercises={found} mine={mine} />
        {!found.length && <OwnExercise />}
      </section>
    </>
  );
}

function OwnExercise() {
  const text = useText();
  return (
    <Link
      to="/new"
      className="flex items-center gap-4 rounded-card border-[1.5px] border-strong border-dashed p-5"
    >
      <span className="grid size-12 flex-none place-items-center rounded-full bg-raised text-green">
        <Icon name="camera" />
      </span>
      <span>
        <strong className="block text-lg font-medium">{text.own_title}</strong>
        <span className="text-soft">{text.own_more}</span>
      </span>
    </Link>
  );
}
