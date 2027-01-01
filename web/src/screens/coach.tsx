import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { continueSession, goBack, pause, type RunView, skip, useRun } from '../coach';
import type { Cue, Phase } from '../engine';
import type { Act } from '../figure/living';
import { exerciseOf } from '../library';
import { type Language, useLanguage, useText, wordsOf } from '../text';
import { NotSaved } from '../ui/not-saved';
import { Title } from '../ui/screen';
import { useLeave } from '../ui/use-leave';
import { phraseText } from '../voice/lines';
import { ExerciseStage } from './exercise-stage';
import { finishOf } from './finished';
import { useGoHome } from './go-home';
import { type Light, PhaseLight } from './phase-light';
import { SessionNow, Times } from './session-now';
import { Careful, Control, HowFar, Keys } from './session-parts';
import { StopQuestion } from './stop-question';
import { useSpaceKey } from './use-space-key';

/** The running session. In a pause there is Home: everything else is there, with its name. */
export function CoachScreen() {
  const run = useRun();
  const [last, setLast] = useState(run); // it stays on the screen until the next page is there
  if (run && run !== last) setLast(run);
  if (!last) return <Navigate to="/" replace />; // after a reload: the session waits on Home
  return <Coach run={run ?? last} isGone={!run} />;
}

/** A key that is held down presses again and again: one skip in half a second is enough. */
function useFirstTap() {
  const last = useRef(Number.NEGATIVE_INFINITY);
  return (act: () => void) => () => {
    const now = performance.now();
    if (now - last.current < 500) return;
    last.current = now;
    act();
  };
}

/** Every phase has its light, so that a look from across the room is enough. */
const LIGHTS: Record<Phase, Light> = {
  intro: null,
  ready: null,
  hold: 'green',
  relax: 'sky',
  switch: 'violet',
  break: 'amber',
  done: 'green',
};
const COLOURS = {
  green: 'text-green',
  sky: 'text-sky',
  amber: 'text-amber',
  violet: 'text-violet',
};

/** The coach moves with the voice: into the position at Hold, and back at Relax. */
const ACTS: Record<Phase, Act> = {
  intro: 'show',
  ready: 'rest',
  hold: 'hold',
  relax: 'rest',
  switch: 'rest',
  break: 'show',
  done: 'rest',
};

/** These count down, so the frame is full already while the coach still says the word. */
const DOWN: Phase[] = ['relax', 'switch', 'break'];
const litOf = ({ phase, second, of, wait }: Cue) =>
  DOWN.includes(phase) && wait === 'voice' ? of : second;

/** The kind word of this step, if it has one: at the very beginning, before a time, or after an exercise. */
function kindWordOf({ say }: Cue, language: Language): string | undefined {
  for (const line of say) {
    if (line.say === 'phrase' && line.shown) {
      return phraseText(line.phrase, wordsOf(language).coach);
    }
  }
}

type CoachProps = {
  run: RunView;
  /** After Stop, or when another tab has ended it. */
  isGone: boolean;
};

function Coach({ run, isGone }: CoachProps) {
  const text = useText();
  const language = useLanguage();
  const leave = useLeave();
  const goHome = useGoHome();
  const { state: from } = useLocation();
  const [asks, setAsks] = useState(false); // whether to stop
  const onceSkip = useFirstTap();
  const { state, cue, items, seconds_left } = run;
  const item = items[cue.item];
  const finish = { ...from, ...finishOf(items, state.done) };
  // Also when nobody pressed Stop: after more than an hour the app has ended and saved it by itself.
  const isOver = state.status === 'finished' || state.status === 'stopped';
  const isPaused = state.status === 'paused';

  const goOn = useEffectEvent(() => {
    if (isOver && finish.done && !isGone) leave('/done', { replace: true, state: finish });
    else goHome();
  });
  useEffect(() => {
    if (isGone || isOver || (isPaused && !asks)) goOn();
  }, [isGone, isOver, isPaused, asks]);
  useSpaceKey(!asks, pause);

  if (!item) return null;
  const words: Record<Phase, string> = {
    intro: text.get_ready,
    ready: text.get_ready,
    hold: item.moves === 'slow' ? text.slowly : item.moves ? text.keep_moving : text.hold,
    relax: text.relax,
    switch: text.other_side,
    break: text.rest,
    done: text.finished_all,
  };
  const kindWord = asks ? undefined : kindWordOf(cue, language);
  const light = asks ? null : LIGHTS[cue.phase];
  const explains = cue.phase === 'intro';
  const isSafety = cue.say.some((each) => each.say === 'phrase' && each.phrase === 'safety');
  const isOwn = !exerciseOf(item.workout_id); // a name that somebody typed can be very long

  return (
    <main className={`player session ${light ? COLOURS[light] : 'text-ink'}`}>
      <PhaseLight light={light} />
      <div className="text-ink [grid-area:head]">
        <NotSaved className="mb-2 rounded-small leading-tight" />
        <div className="flex items-center justify-between gap-3 short:min-h-0 tall:min-h-12">
          <Title
            className={`text-xl tall:text-2xl tiny:portrait:text-lg low:text-base desk:text-4xl ${isOwn ? 'line-clamp-3 short:line-clamp-2' : ''}`}
          >
            {cue.phase === 'break' ? text.next_workout(item.name) : item.name}
          </Title>
          {state.can_go_back && (
            <button
              type="button"
              onClick={goBack}
              className="min-h-12 max-w-[45%] flex-none rounded-full bg-raised px-4 leading-tight font-medium text-green outline outline-line -outline-offset-1"
            >
              {text.go_back}
            </button>
          )}
        </div>
      </div>
      <ExerciseStage
        item={item}
        act={asks ? 'rest' : ACTS[cue.phase]}
        second={litOf(cue)}
        of={cue.of || item.hold_seconds}
        mirrored={cue.side === 2}
      />
      {!explains && (
        <SessionNow
          item={item}
          cue={cue}
          word={asks ? text.paused : words[cue.phase]}
          cheer={cue.phase === 'ready' ? kindWord : undefined}
          end={cue.phase === 'relax' ? kindWord : undefined}
        />
      )}
      {(explains || cue.phase === 'break') && (
        <div
          className={`fades grid min-h-0 content-start gap-2 overflow-y-auto leading-snug text-soft [grid-area:words] tablet:text-lg desk:text-lg low:text-sm ${explains ? 'short:-mt-(--gap)' : ''}`}
        >
          {explains && (
            // Where it is tight, what to watch out for comes first, and right below the coach.
            <div className="short:order-1 not-roomy:hidden">
              {kindWord ? (
                <p className="font-medium text-violet short:hidden">{kindWord}</p>
              ) : (
                <Times item={item} cue={cue} />
              )}
            </div>
          )}
          {isSafety ? (
            <p className="text-ink">{text.about_safety}</p>
          ) : (
            <>
              <Careful id={item.workout_id} />
              {explains && item.description && <p className="short:order-1">{item.description}</p>}
            </>
          )}
        </div>
      )}
      <Keys>
        <Control
          icon="stop"
          name={text.stop}
          onClick={() => {
            setAsks(true);
            pause();
          }}
        />
        <Control large icon="pause" name={text.pause} onClick={pause} />
        <Control
          icon="skip"
          name={text.skip}
          // On the last exercise it would end the session. Only Stop does that, and it asks first.
          disabled={cue.phase !== 'break' && cue.item === items.length - 1}
          onClick={onceSkip(skip)}
        />
      </Keys>
      <HowFar
        items={items}
        done={state.done}
        at={cue.item}
        seconds_left={seconds_left}
        className="grid content-start gap-1.5 pt-1 text-ink [grid-area:foot] sideways:pt-0 low:gap-0.5 desk:pt-0"
      />
      {asks && (
        <StopQuestion
          finish={finish}
          onContinue={() => void continueSession().then(() => setAsks(false))}
          onClose={() => setAsks(false)}
        />
      )}
    </main>
  );
}
