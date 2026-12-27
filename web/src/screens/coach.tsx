import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { goBack, pause, type RunView, resume, skip, stop, useOpenSession, useRun } from '../coach';
import { type Cue, type Phase, repsOf } from '../engine';
import { exerciseOf } from '../library';
import { type Language, useLanguage, useText } from '../text';
import { ButtonLink, RoundButton } from '../ui/button';
import { Confirm } from '../ui/confirm';
import { NotSaved } from '../ui/not-saved';
import { Screen, Title } from '../ui/screen';
import { lines } from '../voice/lines';
import { ContinueButton } from './continue-button';
import type { Finish } from './finished';
import { type Light, PhaseLight } from './phase-light';
import { SessionNow, Times } from './session-now';
import { Careful, Control, SessionBar } from './session-parts';
import { SessionSettings } from './session-settings';
import { SessionStage } from './session-stage';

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
      top={<NotSaved className="rounded-small" />}
      foot={
        late && (
          <>
            {open && <ContinueButton open={open} />}
            <ButtonLink look={open ? 'second' : 'main'} to="/" replace>
              {text.to_plan}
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

/** The encouraging line of this step, if it has one. */
function cheerOf({ say }: Cue, language: Language): string | undefined {
  for (const line of say) {
    if (line.say === 'phrase' && 'when' in lines[line.id]) return lines[line.id][language];
  }
}

function Coach({ run }: { run: RunView }) {
  const text = useText();
  const language = useLanguage();
  const navigate = useNavigate();
  const [over, setOver] = useState<'stop' | 'settings' | null>(null); // what lies over the screen
  const onceSkip = useFirstTap();
  const oncePause = useFirstTap();
  const { state, cue, items, spoken } = run;
  const item = items[cue.item];
  const done = sum(state.done);
  const target = sum(items.map(repsOf));
  const paused = state.status === 'paused';
  // On the last exercise Skip would end the session. Only Stop does that, and it asks first.
  const canSkip = cue.phase === 'break' || cue.item < items.length - 1;
  // Also when nobody pressed Stop: after more than an hour the app has ended and saved it by itself.
  const isOver = state.status === 'finished' || state.status === 'stopped';

  useEffect(() => {
    if (isOver) navigate('/done', { replace: true, state: { done, target } satisfies Finish });
  }, [isOver, done, target, navigate]);
  useSpaceKey(!over, oncePause(paused ? resume : pause));

  if (!item) return null;
  const go = item.moves === 'slow' ? text.slowly : item.moves ? text.keep_moving : text.hold;
  const words: Record<Phase, string> = {
    intro: text.get_ready,
    ready: text.get_ready,
    hold: go,
    relax: text.relax,
    switch: text.other_side,
    break: text.rest,
    done: text.finished_all,
  };
  const word = paused ? text.paused : words[cue.phase];
  const cheer = paused ? undefined : cheerOf(cue, language);
  const light = paused ? null : LIGHTS[cue.phase];
  // How it goes can be read while the coach explains it, and whenever somebody pauses.
  const explains = cue.phase === 'intro' || paused;
  const isSafety = cue.say.some((each) => each.say === 'phrase' && each.id === 'safety');
  // The last word of an exercise, or of a time without a rest. Only what is not there already.
  const isEnd = cue.phase === 'relax' && !cue.of && !paused && spoken !== word;

  const isOwn = !exerciseOf(item.workout_id); // a name that somebody typed can be very long
  const openOver = (what: 'stop' | 'settings') => () => {
    if (!paused) pause();
    setOver(what);
  };
  const goOn = () => {
    resume();
    setOver(null);
  };

  return (
    <main className={`session ${light ? COLOURS[light] : 'text-ink'}`}>
      <PhaseLight light={light} />
      {/* Held sideways there is no height to lose: the name stands beside the buttons, not below. */}
      <div className="text-ink [grid-area:head] sideways:grid sideways:grid-cols-[minmax(0,1fr)_auto] sideways:gap-x-3">
        {over !== 'settings' && (
          <NotSaved className="col-span-full mb-2 rounded-small leading-tight" />
        )}
        <SessionBar items={items} done={state.done} at={cue.item} />
        <div className="mt-1.5 flex min-h-12 items-center gap-3 sideways:contents">
          <p
            className={`flex min-w-0 flex-1 flex-wrap gap-x-3 leading-tight sideways:mt-2 sideways:text-sm ${state.can_go_back ? 'sideways:hidden' : ''}`}
          >
            <span className="min-w-0 font-medium">
              {text.workout_of(cue.item + 1, items.length)}
            </span>
            {!state.can_go_back && (
              <span className="text-soft">
                {text.minutes_left(Math.max(1, Math.ceil(run.seconds_left / 60)))}
              </span>
            )}
          </p>
          {state.can_go_back && (
            <button
              type="button"
              onClick={goBack}
              className="min-h-12 max-w-[45%] rounded-full bg-raised px-4 leading-tight font-medium text-green outline outline-line sideways:mt-1.5 sideways:max-w-none sideways:justify-self-start"
            >
              {text.go_back}
            </button>
          )}
          <RoundButton
            icon="settings"
            name={text.settings}
            onClick={({ detail, currentTarget }) => {
              if (detail) currentTarget.blur(); // as the buttons below: the space bar is for the pause
              openOver('settings')();
            }}
            className="sideways:col-start-2 sideways:row-span-2 sideways:mt-1.5"
          />
        </div>
        <Title
          className={`mt-1 text-xl tall:text-2xl sideways:col-start-1 sideways:mt-0.5 sideways:text-lg low:text-base desk:mt-[2dvh] desk:text-4xl ${isOwn ? 'line-clamp-3 short:line-clamp-2 sideways:line-clamp-2' : ''}`}
        >
          {cue.phase === 'break' ? text.next_workout(item.name) : item.name}
        </Title>
      </div>
      <SessionStage
        item={item}
        cue={cue}
        paused={paused}
        className="aspect-4/5 max-h-full self-center [grid-area:stage]"
      />
      {(cue.phase !== 'intro' || paused) && (
        <SessionNow
          item={item}
          cue={cue}
          word={word}
          cheer={cheer}
          end={isEnd ? spoken : undefined}
        />
      )}
      {(explains || cue.phase === 'break') && (
        <div className="fades grid min-h-0 content-start gap-2 overflow-y-auto leading-snug text-soft [grid-area:words] tablet:text-lg desk:text-lg low:text-sm">
          {state.away && <p className="text-ink">{text.paused_away}</p>}
          {cue.phase === 'intro' && !paused && (
            // Where it is tight, the words about what to watch out for are more important.
            <div className="not-roomy:hidden">
              <Times item={item} cue={cue} />
            </div>
          )}
          {isSafety ? (
            <p className="text-ink">{text.about_safety}</p>
          ) : (
            <>
              <Careful id={item.workout_id} />
              {explains && item.description && <p>{item.description}</p>}
            </>
          )}
        </div>
      )}
      <div className="flex items-start justify-center gap-7 text-ink [grid-area:keys] short:gap-4 sideways:gap-3">
        <Control
          icon="stop"
          name={text.stop}
          className="bg-coral/15 text-coral outline-coral/30"
          onClick={openOver('stop')}
        />
        {paused ? (
          <Control large icon="play" name={text.continue} onClick={oncePause(resume)} />
        ) : (
          <Control large icon="pause" name={text.pause} onClick={oncePause(pause)} />
        )}
        <Control
          icon="skip"
          name={text.skip}
          className="bg-raised outline-line"
          disabled={!canSkip}
          onClick={onceSkip(skip)}
        />
      </div>
      {over === 'settings' && <SessionSettings onClose={goOn} />}
      {over === 'stop' && (
        <Confirm
          title={text.stop_title}
          no={text.continue}
          yes={done ? text.end_and_save : text.stop}
          onNo={goOn}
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

/** On a computer the space bar pauses and goes on, unless a button has the focus. */
function useSpaceKey(on: boolean, act: () => void): void {
  const latest = useRef(act);
  useEffect(() => {
    latest.current = act;
  });
  useEffect(() => {
    if (!on) return;
    const press = (event: KeyboardEvent) => {
      const free = !(event.target instanceof Element && event.target.closest('button, a, dialog'));
      if (event.key !== ' ' || event.repeat || !free) return;
      event.preventDefault();
      latest.current();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [on]);
}
