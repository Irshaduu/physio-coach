import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { goBack, pause, type RunView, resume, skip, stop, useRun } from '../coach';
import type { Phase } from '../engine';
import { useText } from '../text';
import { Button, ButtonLink } from '../ui/button';
import { Confirm } from '../ui/confirm';
import { Icon } from '../ui/icon';
import { Screen, Title } from '../ui/screen';
import { CountRing } from './count-ring';
import type { Finish } from './finished';

const sum = (numbers: number[]) => numbers.reduce((total, each) => total + each, 0);

export function CoachScreen() {
  const run = useRun();
  return run ? <Coach run={run} /> : <NoRun />;
}

/** Also shown for a moment while a session starts, so it does not say anything at once. */
function NoRun() {
  const text = useText();
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 1500);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Screen
      title={text.title_coach}
      foot={
        late && (
          <ButtonLink to="/" replace>
            {text.to_workouts}
          </ButtonLink>
        )
      }
    >
      {late && <p className="text-soft">{text.no_run}</p>}
    </Screen>
  );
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
        <div className="flex w-full items-center justify-between gap-x-3">
          {state.can_go_back ? (
            <button
              type="button"
              onClick={goBack}
              className="-ml-1.5 flex min-h-12 items-center gap-1.5 pr-2 text-lg font-semibold text-green"
            >
              <Icon name="back" size={20} />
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
            className="-mr-2 min-h-12 flex-none px-2 not-roomy:shrink not-roomy:wrap-anywhere text-[min(var(--text-base),4.5vw)] font-semibold text-soft underline underline-offset-4"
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
        <div className="flex w-full flex-1 flex-col items-center gap-2 sideways:grid sideways:grid-cols-[auto_1fr] sideways:gap-x-6">
          <div className="text-ink sideways:self-end">
            <Title>{cue.phase === 'break' ? text.next_workout(item.name) : item.name}</Title>
          </div>
          <CountRing item={item} cue={cue} />
          <div className="flex w-full flex-col items-center gap-1 sideways:self-start">
            <p className="text-3xl leading-tight font-extrabold">{phase}</p>
            <p className="text-xl font-semibold text-ink">
              {cue.rep
                ? text.times_of(cue.rep, item.reps)
                : text.numbers(item.reps, item.hold_seconds)}
            </p>
            <p className="line-clamp-4 min-h-12 text-soft wrap-anywhere">{line}</p>
          </div>
        </div>
      </div>
      <div className="sticky bottom-0 bg-ground px-5 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex gap-2.5 not-roomy:flex-wrap">
          {paused ? (
            <Button onClick={resume} className="flex-[2_1_10rem]">
              <Icon name="play" size={20} />
              {text.go_on}
            </Button>
          ) : (
            <Button onClick={pause} className="flex-[2_1_10rem]">
              {text.pause}
            </Button>
          )}
          {canSkip && (
            <Button look="second" onClick={skip} className="min-w-max flex-[1_1_6rem] text-ink">
              {text.skip}
            </Button>
          )}
        </div>
      </div>
      {stopping && (
        <Confirm
          title={text.stop_title}
          no={text.keep_going}
          yes={text.end_and_save}
          onNo={() => {
            resume();
            setStopping(false);
          }}
          onYes={() => {
            stop();
            navigate('/done', { replace: true, state: { done, target } satisfies Finish });
          }}
        >
          {done > 0 && text.stop_more}
        </Confirm>
      )}
    </main>
  );
}
