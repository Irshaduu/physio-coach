import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { goBack, pause, type RunView, resume, skip, stop, useOpenSession, useRun } from '../coach';
import { type Cue, type Phase, repsOf } from '../engine';
import { exerciseOf } from '../library';
import { type Language, useLanguage, useText } from '../text';
import { ButtonLink } from '../ui/button';
import { Confirm } from '../ui/confirm';
import { Icon, type IconName } from '../ui/icon';
import { Screen, Title } from '../ui/screen';
import { lines } from '../voice/lines';
import { ContinueButton } from './continue-button';
import type { Finish } from './finished';
import { type Light, PhaseLight } from './phase-light';
import { SessionBar, Times } from './session-parts';
import { SessionRing } from './session-ring';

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
  const [stopping, setStopping] = useState(false);
  const onceSkip = useFirstTap();
  const oncePause = useFirstTap();
  const { state, cue, items, spoken } = run;
  const item = items[cue.item];
  const done = sum(state.done);
  const target = sum(items.map(repsOf));
  const paused = state.status === 'paused';
  // On the last exercise Skip would end the session. Only Stop does that, and it asks first.
  const canSkip = cue.phase === 'break' || cue.item < items.length - 1;
  const finished = state.status === 'finished';

  useEffect(() => {
    if (finished) navigate('/done', { replace: true, state: { done, target } satisfies Finish });
  }, [finished, done, target, navigate]);
  useSpaceKey(!stopping, oncePause(paused ? resume : pause));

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
  const cheer = cheerOf(cue, language);
  // While the coach explains an exercise, the words are more important than the ring. They stay when
  // somebody pauses, because that is what people do who need more time to read.
  const explains = cue.phase === 'intro';
  const resting = cue.phase === 'break';
  // Only what is not on the screen already.
  let line = cheer ?? '';
  if (cue.say.some((each) => each.say === 'phrase' && each.id === 'safety')) {
    line = text.about_safety;
  } else if (explains) line = item.description;
  else if (paused) line = state.away ? text.paused_away : '';
  else if (cue.phase === 'relax' && !cue.of) line = spoken;
  const light = paused ? null : LIGHTS[cue.phase];
  // Nobody starts an exercise without its warning, so the picture gives way to it on small phones.
  const careful = resting || (explains && line === item.description);

  return (
    <main
      className={`mx-auto flex h-dvh min-h-[33rem] w-full max-w-xl flex-col sideways:grid sideways:min-h-0 sideways:max-w-5xl sideways:grid-cols-2 sideways:grid-rows-[auto_auto_auto_minmax(0,1fr)_auto] sideways:gap-x-6 desk:max-w-6xl ${light ? COLOURS[light] : 'text-ink'}`}
    >
      <PhaseLight light={light} />
      <div className="px-5 pt-[max(0.75rem,env(safe-area-inset-top))] sideways:col-span-2 desk:px-10 desk:pt-8">
        <SessionBar items={items} done={state.done} at={cue.item} />
        <div className="mt-2 flex min-h-12 items-center justify-between gap-x-3 text-soft">
          <p className="font-medium text-ink">{text.workout_of(cue.item + 1, items.length)}</p>
          {state.can_go_back ? (
            <button
              type="button"
              onClick={goBack}
              className="min-h-12 rounded-full bg-raised px-5 font-medium text-green outline outline-line"
            >
              {text.go_back}
            </button>
          ) : (
            <p className="text-right">
              {text.minutes_left(Math.max(1, Math.ceil(run.seconds_left / 60)))}
            </p>
          )}
        </div>
      </div>
      {/* On the smallest phones, or with very large text, the middle scrolls. The buttons stay. On a
          phone held sideways the coach has the left half, and everything else the right one. */}
      <div className="no-bar flex min-h-0 flex-1 flex-col overflow-y-auto px-5 text-center sideways:contents desk:grid desk:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] desk:grid-rows-[1fr_auto_1fr] desk:gap-x-14 desk:px-10">
        <div className="mt-1 text-ink sideways:col-start-2 sideways:row-start-2 sideways:pr-5 sideways:text-center desk:col-start-2 desk:row-start-1 desk:self-end desk:text-left">
          <Title
            className={`${careful ? 'text-xl tall:text-2xl' : ''} sideways:line-clamp-2 sideways:pb-0.5 sideways:text-lg sideways:max-[36rem]:text-base desk:text-4xl`}
          >
            {cue.phase === 'break' ? text.next_workout(item.name) : item.name}
          </Title>
        </div>
        <div
          className={`grid flex-1 place-items-center py-1 [container-type:size] ${careful ? 'min-h-28' : 'min-h-38'} ${careful && explains ? '[@media(max-height:36rem)]:min-h-18' : ''} sideways:col-start-1 sideways:row-span-4 sideways:row-start-2 sideways:min-h-0 desk:col-start-1 desk:row-span-3 desk:row-start-1`}
        >
          <div className="w-[min(100cqw,100cqh-1.5rem,38rem)]">
            <SessionRing item={item} cue={cue} paused={paused} />
          </div>
        </div>
        <div
          className={`grid justify-items-center gap-1 ${explains && !paused ? 'sideways:hidden' : ''} sideways:col-start-2 sideways:row-start-3 sideways:pr-5 desk:col-start-2 desk:row-start-2 desk:my-6 desk:justify-items-start desk:text-left`}
        >
          {(!explains || paused) && (
            <p className="text-3xl leading-tight font-semibold sideways:text-2xl desk:text-4xl">
              {word}
            </p>
          )}
          <div
            className={`grid justify-items-center gap-1 desk:justify-items-start ${careful ? 'sideways:hidden' : ''}`}
          >
            <Times item={item} cue={cue} />
          </div>
        </div>
        <div className="grid min-h-16 content-start justify-items-center pt-1.5 sideways:no-bar sideways:col-start-2 sideways:row-start-4 sideways:min-h-0 sideways:overflow-y-auto sideways:pr-5 sideways:text-center tall:min-h-19 desk:col-start-2 desk:row-start-3 desk:justify-items-start desk:text-left">
          <p
            className={`wrap-anywhere desk:text-lg ${cheer && !paused ? 'text-violet' : 'text-soft'}`}
          >
            {line}
          </p>
          {careful && <Careful id={item.workout_id} />}
        </div>
      </div>
      <div className="flex items-start justify-center gap-7 px-5 pt-2 sideways:gap-4 sideways:px-0 pb-[max(1rem,env(safe-area-inset-bottom))] text-ink sideways:col-start-2 sideways:row-start-5 sideways:pb-2 desk:pb-10">
        <Control
          icon="stop"
          name={text.stop}
          className="bg-coral/15 text-coral outline-coral/30"
          onClick={() => {
            if (!paused) pause();
            setStopping(true);
          }}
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

/**
 * What to watch out for with a ready-made exercise. The coach reads the description aloud but not
 * this, so where there is little room it comes first.
 */
function Careful({ id }: { id: string }) {
  const exercise = exerciseOf(id);
  const ml = useLanguage() === 'ml';
  if (!exercise) return null;
  return (
    <p className="order-first flex gap-2 pb-1.5 text-left text-soft sideways:text-sm tall:order-none tall:pt-2">
      <span className="pt-0.5 text-amber">
        <Icon name="care" size={20} />
      </span>
      {(ml && exercise.careful_ml) || exercise.careful}
    </p>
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

type ControlProps = {
  icon: IconName;
  name: string;
  onClick: () => void;
  large?: boolean;
  disabled?: boolean;
  className?: string;
};

/** Round, as on a music player, with its name below it. */
function Control({ icon, name, onClick, large, disabled, className = '' }: ControlProps) {
  return (
    <button
      type="button"
      onClick={({ detail, currentTarget }) => {
        if (detail) currentTarget.blur(); // after a click the space bar pauses, and not this button
        onClick();
      }}
      disabled={disabled}
      className={`group grid w-24 justify-items-center gap-1.5 rounded-field text-tab leading-tight font-medium ${disabled ? 'invisible' : ''}`}
    >
      <span
        className={`grid place-items-center rounded-full transition-transform duration-200 ease-out group-active:scale-90 ${large ? 'size-20 bg-linear-to-b from-go-top to-go text-on-go shadow-go' : `mt-2.5 size-15 outline -outline-offset-1 ${className}`}`}
      >
        <Icon name={icon} size={large ? 38 : 26} />
      </span>
      {name}
    </button>
  );
}
