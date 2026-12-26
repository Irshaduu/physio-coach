import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { goBack, pause, type RunView, resume, skip, stop, useOpenSession, useRun } from '../coach';
import type { Phase } from '../engine';
import { useText } from '../text';
import { Button, ButtonLink } from '../ui/button';
import { Confirm } from '../ui/confirm';
import { Icon } from '../ui/icon';
import { Screen, Title } from '../ui/screen';
import { ContinueButton } from './continue-button';
import { CountRing } from './count-ring';
import type { Finish } from './finished';

const sum = (numbers: number[]) => numbers.reduce((total, each) => total + each, 0);

export function CoachScreen() {
  const run = useRun();
  return run ? <Coach run={run} /> : <NoRun />;
}

/**
 * After a reload: here it goes on. Also shown for a moment while a session starts, so it does not say
 * anything at once.
 */
function NoRun() {
  const text = useText();
  const open = useOpenSession();
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 500);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Screen
      title={text.title_coach}
      foot={
        late && (
          <>
            {open && <ContinueButton open={open} />}
            <ButtonLink look={open ? 'second' : 'main'} to="/" replace>
              {text.to_workouts}
            </ButtonLink>
          </>
        )
      }
    >
      {late && !open && <p className="text-soft">{text.no_run}</p>}
    </Screen>
  );
}

/** Shaky hands tap twice. The second tap within half a second does nothing. */
function useFirstTap() {
  const last = useRef(Number.NEGATIVE_INFINITY);
  return (act: () => void) => () => {
    const now = performance.now();
    if (now - last.current < 500) return;
    last.current = now;
    act();
  };
}

const COLOURS: Record<Phase, string> = {
  intro: 'text-ink',
  ready: 'text-ink',
  hold: 'text-green',
  relax: 'text-blue',
  break: 'text-blue',
  done: 'text-green',
};

function Coach({ run }: { run: RunView }) {
  const text = useText();
  const navigate = useNavigate();
  const [stopping, setStopping] = useState(false);
  const onceSkip = useFirstTap();
  const oncePause = useFirstTap();
  const { state, cue, items, spoken } = run;
  const item = items[cue.item];
  const done = sum(state.done);
  const target = sum(items.map((each) => each.reps));
  const paused = state.status === 'paused';
  // On the last workout Skip would end the session. Only Stop does that, and it asks first.
  const canSkip = cue.phase === 'break' || cue.item < items.length - 1;
  const finished = state.status === 'finished';

  useEffect(() => {
    if (finished) navigate('/done', { replace: true, state: { done, target } satisfies Finish });
  }, [finished, done, target, navigate]);

  if (!item) return null;
  const words: Record<Phase, string> = {
    intro: text.get_ready,
    ready: text.get_ready,
    hold: text.hold,
    relax: text.relax,
    break: text.rest,
    done: text.title_finished,
  };
  const phase = paused ? text.paused : words[cue.phase];
  const safety = cue.say.some((line) => line.say === 'phrase' && line.id === 'safety');
  let line = spoken;
  if (paused) line = state.away ? text.paused_away : '';
  else if (safety) line = text.about_safety;
  else if (/^\d+$/.test(spoken) || spoken === phase) line = ''; // it is on the screen already

  return (
    <main
      className={`mx-auto flex min-h-dvh w-full max-w-xl flex-col text-center sideways:max-w-4xl ${paused ? 'text-ink' : COLOURS[cue.phase]}`}
    >
      <div className="flex flex-1 flex-col items-center gap-2 px-5 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="flex w-full items-center justify-between gap-x-3 not-roomy:flex-wrap">
          {state.can_go_back ? (
            <button
              type="button"
              onClick={goBack}
              className="min-h-12 pr-2 text-left text-lg leading-snug font-semibold text-green underline underline-offset-4"
            >
              {text.go_back}
            </button>
          ) : (
            <p className="text-left leading-snug text-soft">
              <span className="block font-semibold text-ink">
                {text.workout_of(cue.item + 1, items.length)}
              </span>
              <span className="not-roomy:sr-only">
                {text.minutes_left(Math.max(1, Math.ceil(run.seconds_left / 60)))}
              </span>
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              if (!paused) pause();
              setStopping(true);
            }}
            className="-mr-2 min-h-12 flex-none px-2 font-semibold text-soft underline underline-offset-4"
          >
            {text.stop}
          </button>
        </div>
        <div
          aria-hidden="true"
          className="h-2 w-full flex-none overflow-hidden rounded-field bg-track"
        >
          <div
            className="h-full origin-left bg-green transition-transform"
            style={{ transform: `scaleX(${target ? done / target : 0})` }}
          />
        </div>
        <div className="flex w-full flex-1 flex-col items-center gap-2 [container-type:inline-size] sideways:grid sideways:grid-cols-[auto_1fr] sideways:gap-x-6">
          <div className="text-ink sideways:self-end">
            <Title>{cue.phase === 'break' ? text.next_workout(item.name) : item.name}</Title>
          </div>
          <CountRing item={item} cue={cue} />
          <div className="flex w-full flex-col items-center gap-1 sideways:self-start">
            <p className="text-3xl leading-tight font-extrabold tall:text-4xl">{phase}</p>
            <p className="text-lg font-semibold text-ink tall:text-xl">
              {cue.rep
                ? text.times_of(cue.rep, item.reps)
                : text.numbers(item.reps, item.hold_seconds)}
            </p>
            <div className="h-18 tall:h-24">
              <p className="line-clamp-3 text-soft wrap-anywhere tall:line-clamp-4">{line}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="sticky bottom-0 bg-ground px-5 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex gap-2.5 not-roomy:flex-wrap">
          {paused ? (
            <Button onClick={oncePause(resume)} className="flex-[2_1_10rem]">
              <Icon name="play" size={20} />
              {text.continue}
            </Button>
          ) : (
            <Button onClick={oncePause(pause)} className="flex-[2_1_10rem]">
              {text.pause}
            </Button>
          )}
          {canSkip && (
            <Button
              look="second"
              onClick={onceSkip(skip)}
              className="min-w-max flex-[1_1_6rem] text-ink"
            >
              {text.skip}
            </Button>
          )}
        </div>
      </div>
      {stopping && (
        <Confirm
          title={text.stop_title}
          no={text.continue}
          yes={done ? text.end_and_save : text.stop}
          onNo={() => {
            resume();
            setStopping(false);
          }}
          onYes={() => {
            stop();
            navigate('/done', { replace: true, state: { done, target } satisfies Finish });
          }}
        >
          {done ? text.stop_more : text.finished_nothing}
        </Confirm>
      )}
    </main>
  );
}
