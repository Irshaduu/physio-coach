/** The one session of this app: starting it, saving it, and finding it again. */
import {
  countSessions,
  endRun,
  loadRun,
  readList,
  readMe,
  readPhoneId,
  readSettings,
  saveRun,
} from '../db';
import {
  type Clock,
  type Cue,
  createRunner,
  type Item,
  type Line,
  type Run,
  type Runner,
  type RunState,
  secondsLeft,
} from '../engine';
import { newId } from '../id';
import type { Language } from '../text/texts';
import { createVoice } from '../voice';
import { lineFor } from '../voice/lines';
import { keepAwake } from './awake';
import { endedSession } from './ended';
import { followPlan } from './follow';
import { comeBackTo, itemsOf, stepsOf } from './steps';

const TOO_OLD = 60 * 60 * 1000;
const GET_READY = 3; // seconds
const AGAIN = 1000; // when the phone's tables did not answer

type Live = { run: Run; cues: Cue[]; state: RunState; runner: Runner };
export type View = { state: RunState; cue: Cue; items: Item[]; seconds_left: number };
/** A session that waits for Continue. `away`: the phone had stopped the app. */
export type Waiting = { run: Run; away: boolean };

let live: Live | null = null; // in this app, also when it is over
let left: Run | null = null; // found on the phone
let starting: Promise<void> | null = null;
let isPaused = false; // pressed while it was starting
let onPhone: string | null = null; // the session that the phone is known to have
let saving: Promise<void> = Promise.resolve(); // one after the other
const unsaved: (() => Promise<void>)[] = []; // ended while the phone was full

let view: View | null = null;
let waiting: Waiting | null | undefined; // undefined: nobody has looked yet
const listeners = new Set<() => void>();

const clock: Clock = {
  now: Date.now, // the only clock that goes on while the phone sleeps
  after(ms, run) {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
};

let language: Language = 'en'; // until the screens say which one
const voice = createVoice(() => ({ language, items: live?.run.items ?? [] }));

/** The coach speaks the language that the screens show. */
export function speakIn(now: Language): void {
  language = now;
}

export const getView = () => view;
export const getWaiting = () => waiting;

export function subscribe(listener: () => void): () => void {
  if (!listeners.size) document.addEventListener('visibilitychange', onFront);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) document.removeEventListener('visibilitychange', onFront);
  };
}

/** Ready as soon as the coach begins. */
export function startSession(): Promise<void> {
  return begin(async () => {
    await look();
    const old = runThatWaits();
    forget();
    if (old) end(old, 'stopped');
    await startNew();
  });
}

/** Goes on with the plan as it is now, or with its next exercise. After an hour this is a new session. */
export function continueSession(skips = false): Promise<void> {
  return begin(async () => {
    await look();
    const run = runThatWaits();
    if (!run) return startNew();
    const next = await following(run);
    if (next.items.length) play(next, skips ? 'skip' : 'again');
  });
}

export function pause(): void {
  if (live?.state.status === 'running') live.runner.pause();
  else if (starting) isPaused = true;
}

export function skip(): void {
  live?.runner.skip();
}

export function goBack(): void {
  live?.runner.goBack();
}

/** Ends the session that waits. What was done is measured by the plan as it is now. */
export function stop(): void {
  const run = runThatWaits();
  if (!run || starting) return;
  forget();
  end(run, 'stopped', following);
  publish();
  if (!run.done.some((reps) => reps > 0)) return;
  void voice.say([{ say: 'phrase', phrase: lineFor('early', run.nth, 0) }]);
}

/** For the screens: they stay empty until it is known. A phone that was asleep may need a moment. */
export function lookNow(): void {
  look().catch(() => setTimeout(lookNow, AGAIN));
}

/** Finds a session that was left open, and closes one that is too old to go on. */
export async function look(): Promise<void> {
  for (const work of unsaved.splice(0)) keep(work);
  await saving;
  const run = await loadRun();
  const mine = openLive();
  const known = mine?.state.status === 'paused' && onPhone === mine.run.session_id;
  const isNewer = !!run && !!mine && run.last_active_at > mine.run.last_active_at;
  if (known && (run?.session_id !== onPhone || isNewer)) {
    forget(); // somebody else uses this phone now, or another tab has ended it or gone on with it
  } else if (mine) {
    if (tooOld(mine.run)) mine.runner.stop();
    return;
  }
  left = null;
  onPhone = run?.session_id ?? null;
  if (run && tooOld(run)) end(run, 'stopped');
  else if (run) {
    const cues = stepsOf(run);
    if (cues[comeBackTo(cues, run.index)]?.phase === 'done') end(run, 'finished');
    else left = run;
  }
  publish();
}

/** Only one at a time: a double tap starts one session, and both taps are answered when it is there. */
function begin(work: () => Promise<void>): Promise<void> {
  isPaused = false;
  if (starting) return starting;
  if (live?.state.status === 'running') return Promise.resolve();
  voice.unlock();
  starting = work().finally(() => {
    starting = null;
    publish();
  });
  return starting;
}

async function startNew() {
  await saving;
  const list = await readList();
  if (!list.length) return;
  const now = new Date();
  const items = itemsOf(list);
  const nth = await countSessions();
  const run: Run = {
    phone_id: await readPhoneId(),
    session_id: newId(),
    started_at: now.toISOString(),
    utc_offset_minutes: -now.getTimezoneOffset(),
    items,
    nth,
    break_seconds: (await readSettings()).break_seconds,
    index: 0,
    done: items.map(() => 0),
    last_active_at: now.toISOString(),
  };
  play(run, 'new');
}

function play(run: Run, how: 'new' | 'again' | 'skip') {
  const cues = stepsOf(run);
  const index = comeBackTo(cues, run.index);
  const runner = createRunner({
    cues,
    clock,
    speaker: voice,
    onChange: (state) => changed(mine, state),
  });
  const { done } = run;
  const state: RunState = { status: 'paused', index, done, can_go_back: false, away: false };
  const mine: Live = { run, cues, state, runner };
  live = mine;
  left = null;
  runner.start({ index, done }, how === 'again' ? againAt(cues[index]) : []);
  if (how === 'skip') runner.skip();
  if (isPaused) runner.pause();
}

/** Said first after a break, with a moment to get back into the position. */
function againAt(cue: Cue | undefined): Line[] {
  const again: Line = { say: 'phrase', phrase: 'again' };
  return cue?.phase === 'ready' ? [again, { say: 'nothing', seconds: GET_READY }] : [again];
}

function changed(mine: Live, state: RunState) {
  if (mine !== live) return;
  const { state: before, run } = mine;
  const active = state.status !== 'stopped' && !state.away;
  mine.state = state;
  mine.run = {
    ...run,
    index: state.index,
    done: state.done,
    last_active_at: active ? new Date().toISOString() : run.last_active_at,
  };
  if (state.status !== before.status) keepAwake(state.status === 'running');

  const paused = state.status === 'paused' && before.status !== 'paused';
  const jumped = state.index !== before.index && state.index !== before.index + 1;
  if (state.status === 'finished' || state.status === 'stopped') end(mine.run, state.status);
  else if (paused || jumped || state.done !== before.done) {
    const kept = mine.run;
    save(async () => {
      if (await saveRun(kept)) onPhone = kept.session_id;
      else if (mine === live) {
        forget(); // another tab gave this phone to somebody else
        publish();
      }
    });
  }
  publish();
}

/** Keeps the session for good, and forgets the run unless another one took its place. */
function end(run: Run, status: 'finished' | 'stopped', last?: (run: Run) => Promise<Run>) {
  left = null;
  keep(async () => {
    const over = last ? await last(run) : run;
    await endRun(over, endedSession(over, status, (await readMe())?.daily_goal ?? 1));
  });
}

async function following(run: Run): Promise<Run> {
  const [list, { break_seconds }] = await Promise.all([readList(), readSettings()]);
  return followPlan(run, list, break_seconds);
}

/** What does not fit on the phone now is tried again whenever the app comes to the front. */
function keep(work: () => Promise<void>) {
  save(() =>
    work().catch((problem) => {
      unsaved.push(work);
      throw problem;
    }),
  );
}

/** Counting goes on when saving fails. */
function save(work: () => Promise<void>) {
  saving = saving.then(work).catch((problem) => console.error(problem));
}

function forget() {
  const old = live;
  live = null;
  old?.runner.stop();
}

function openLive(): Live | null {
  return live && (live.state.status === 'running' || live.state.status === 'paused') ? live : null;
}

const runThatWaits = () => (live?.state.status === 'paused' ? live.run : left);

function tooOld(run: Run): boolean {
  return Date.now() - Date.parse(run.last_active_at) > TOO_OLD;
}

function onFront() {
  if (document.visibilityState !== 'visible') return;
  if (live?.state.status === 'running') keepAwake(true);
  lookNow();
}

function publish() {
  const cue = live?.cues[live.state.index];
  view =
    live && cue
      ? {
          state: live.state,
          cue,
          items: live.run.items,
          seconds_left: secondsLeft(live.cues, live.state.index),
        }
      : null;
  const run = runThatWaits();
  waiting = run && { run, away: !!live?.state.away };
  for (const tell of listeners) tell();
}
