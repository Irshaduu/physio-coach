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
import { type Language, phoneLanguage } from '../text/texts';
import { createVoice } from '../voice';
import { lineFor, lines } from '../voice/lines';
import { keepAwake } from './awake';
import { endedSession } from './ended';
import { comeBackTo, itemsOf, stepsOf } from './steps';

const TOO_OLD = 60 * 60 * 1000;
const GET_READY = 3; // seconds

type Live = { run: Run; cues: Cue[]; state: RunState; runner: Runner };
export type View = { state: RunState; cue: Cue; items: Item[]; seconds_left: number };
export type Open = { item: Item; done: number };

let live: Live | null = null; // in this app, also when it is over
let left: { run: Run; open: Open } | null = null; // found on the phone
let starting = false;
let wish: 'pause' | 'stop' | null = null; // pressed while it was starting
let onPhone: string | null = null; // the session that the phone is known to have
let saving: Promise<void> = Promise.resolve(); // one after the other
const unsaved: (() => Promise<void>)[] = []; // ended while the phone was full

let view: View | null = null;
let open: Open | null = null;
const listeners = new Set<() => void>();

const clock: Clock = {
  now: Date.now, // the only clock that goes on while the phone sleeps
  after(ms, run) {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
};

let language: Language = phoneLanguage();
const voice = createVoice(() => ({ language, items: live?.run.items ?? [] }));

/** The coach speaks the language that the screens show. */
export function speakIn(now: Language): void {
  language = now;
}

export const getView = () => view;
export const getOpen = () => open;

export function subscribe(listener: () => void): () => void {
  if (!listeners.size) document.addEventListener('visibilitychange', onFront);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) document.removeEventListener('visibilitychange', onFront);
  };
}

export function startSession(): void {
  begin(async () => {
    await look();
    const old = openLive()?.run ?? left?.run;
    forget();
    if (old) end(old, 'stopped');
    await startNew();
  });
}

/** After an hour this is a new session. */
export function continueSession(): void {
  begin(async () => {
    await look();
    const run = openLive()?.run ?? left?.run;
    if (run) play(run, true);
    else await startNew();
  });
}

export function resume(): void {
  const mine = openLive();
  if (mine?.state.status !== 'paused') return;
  if (tooOld(mine.run)) {
    startSession();
    return;
  }
  voice.unlock();
  mine.runner.resume();
}

export function pause(): void {
  if (starting) wish = 'pause';
  else live?.runner.pause();
}

export function skip(): void {
  const mine = openLive();
  if (mine && tooOld(mine.run)) mine.runner.stop();
  else mine?.runner.skip();
}

export function goBack(): void {
  live?.runner.goBack();
}

export function stop(): void {
  if (starting) wish = 'stop';
  const mine = starting ? null : openLive();
  if (!mine) return;
  mine.runner.stop();
  if (!mine.state.done.some((reps) => reps > 0)) return;
  void voice.say([{ say: 'phrase', phrase: lineFor('early', mine.run.nth ?? 0, 0) }]);
}

/** Finds a session that was left open, and closes one that is too old to go on. */
export async function look(): Promise<void> {
  for (const work of unsaved.splice(0)) keep(work);
  await saving;
  const run = await loadRun();
  const mine = openLive();
  const known = mine?.state.status === 'paused' && onPhone === mine.run.session_id;
  if (known && run?.session_id !== onPhone) {
    forget(); // somebody else uses this phone now, or another tab ended it
  } else if (mine) {
    if (tooOld(mine.run)) mine.runner.stop();
    return;
  }
  left = null;
  onPhone = run?.session_id ?? null;
  if (run && tooOld(run)) end(run, 'stopped');
  else if (run) {
    const cues = stepsOf(run.items, run);
    const cue = cues[comeBackTo(cues, run.index)] as Cue;
    const item = run.items[cue.item];
    if (cue.phase === 'done') end(run, 'finished');
    else if (item) left = { run, open: { item, done: run.done[cue.item] ?? 0 } };
  }
  publish();
}

/** Only one at a time, so a double tap starts one session. */
function begin(work: () => Promise<void>) {
  wish = null;
  if (starting || live?.state.status === 'running') return;
  voice.unlock();
  starting = true;
  publish();
  void work().finally(() => {
    starting = false;
    publish();
  });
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
    first_session: !nth,
    nth,
    break_seconds: (await readSettings()).break_seconds,
    index: 0,
    done: items.map(() => 0),
    last_active_at: now.toISOString(),
  };
  play(run);
}

function play(run: Run, isAgain = false) {
  const cues = stepsOf(run.items, run);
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
  starting = false;
  runner.start({ index, done }, isAgain ? againAt(cues[index]) : []);
  if (wish) runner[wish]();
}

/** Said first after a break, with a moment to get back into the position. */
function againAt(cue: Cue | undefined): Line[] {
  const again: Line = { say: 'phrase', phrase: lines.again };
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
function end(run: Run, status: 'finished' | 'stopped') {
  left = null;
  keep(async () => {
    await endRun(run, endedSession(run, status, (await readMe())?.daily_goal ?? 1));
  });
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

function tooOld(run: Run): boolean {
  return Date.now() - Date.parse(run.last_active_at) > TOO_OLD;
}

function onFront() {
  if (document.visibilityState !== 'visible') return;
  if (live?.state.status === 'running') keepAwake(true);
  void look();
}

function publish() {
  const mine = starting ? null : live;
  const cue = mine?.cues[mine.state.index];
  view =
    mine && cue
      ? {
          state: mine.state,
          cue,
          items: mine.run.items,
          seconds_left: secondsLeft(mine.cues, mine.state.index),
        }
      : null;
  open = openOf(openLive()) ?? left?.open ?? null;
  for (const tell of listeners) tell();
}

function openOf(mine: Live | null): Open | null {
  const cue = mine?.cues[comeBackTo(mine.cues, mine.state.index)];
  const item = cue && mine?.run.items[cue.item];
  return item ? { item, done: mine?.state.done[cue.item] ?? 0 } : null;
}
