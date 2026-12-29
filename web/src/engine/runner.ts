import { lines } from '../voice/lines';
import { skipFrom } from './cues';
import type { Cue, Line, Runner, RunnerOptions, RunState } from './types';

const SECOND = 1000;
const GO_BACK_FOR = 6 * SECOND;
const AWAY = 3 * SECOND; // this much later than planned: the phone had stopped the app

/**
 * Walks through the steps. A timed step ends at a deadline that it shares with the timed steps
 * around it, so ten of them take ten seconds however long each one's work takes.
 */
export function createRunner({ cues, clock, speaker, onChange }: RunnerOptions): Runner {
  let state: RunState = {
    status: 'paused',
    index: 0,
    done: [],
    can_go_back: false,
    away: false,
  };
  let turn = 0; // whatever still answers for an older turn is ignored
  let deadline: number | null = null; // the end of the last timed step, null after anything else
  let cancelTimer = () => {};
  let cancelGoBack = () => {};
  let goBackTo = 0;

  const open = () => state.status === 'running' || state.status === 'paused';

  function change(part: Partial<RunState>) {
    state = { ...state, ...part };
    onChange(state);
  }

  /** Ends whatever is going on: its timer, its voice, and its right to move on. */
  function halt() {
    turn++;
    cancelTimer();
    speaker.silence();
    deadline = null;
  }

  /** `before`: what the coach says first, only this time. */
  function enter(index: number, part: Partial<RunState> = {}, before: Line[] = []) {
    const cue = cues[index] as Cue;
    const mine = ++turn;
    if (cue.phase === 'done') {
      cancelGoBack();
      change({ ...part, index, status: 'finished', can_go_back: false, away: false });
      void speaker.say(cue.say);
      return;
    }
    change({ ...part, index, status: 'running', away: false });
    if (cue.wait === 'clock') count(cue);
    else {
      deadline = null;
      const late = watch();
      void speaker.say([...before, ...cue.say]).then(() => {
        if (mine !== turn) return;
        cancelTimer();
        if (late()) goAway();
        else leave(cue);
      });
    }
  }

  /** One timed step. */
  function count(cue: Cue) {
    if (cue.say.length) void speaker.say(cue.say);
    const now = clock.now();
    const due = (deadline ?? now) + SECOND;
    deadline = due;
    // Never longer than a second, also when the phone's clock is set back.
    cancelTimer = clock.after(Math.min(SECOND, Math.max(0, due - now)), () => {
      if (clock.now() - due > AWAY) goAway();
      else leave(cue);
    });
  }

  function leave(cue: Cue) {
    const { done } = state;
    const more = done.map((reps, item) => (item === cue.item ? Math.max(reps, cue.done) : reps));
    enter(state.index + 1, { done: cue.counts ? more : done });
  }

  /** Looks once a second during speech whether the phone had stopped the app. */
  function watch(): () => boolean {
    let due = 0;
    const late = () => clock.now() - due > AWAY;
    const wait = () => {
      due = clock.now() + SECOND;
      cancelTimer = clock.after(SECOND, () => (late() ? goAway() : wait()));
    };
    wait();
    return late;
  }

  function goAway() {
    halt();
    change({ status: 'paused', away: true });
  }

  return {
    start(from, before) {
      halt();
      cancelGoBack();
      const items = (cues.at(-1)?.item ?? 0) + 1;
      const done = from?.done ?? Array<number>(items).fill(0);
      enter(from?.index ?? 0, { done, can_go_back: false }, before);
    },
    pause() {
      if (state.status !== 'running') return;
      halt();
      change({ status: 'paused' });
    },
    resume() {
      if (state.status === 'paused') enter(state.index);
    },
    skip() {
      if (!open()) return;
      halt();
      cancelGoBack();
      goBackTo = state.index;
      cancelGoBack = clock.after(GO_BACK_FOR, () => change({ can_go_back: false }));
      const isRest = cues[state.index]?.phase === 'break'; // the exercise before it is done
      const before: Line[] = isRest ? [] : [{ say: 'phrase', phrase: lines.skipped }];
      enter(skipFrom(cues, state.index), { can_go_back: true }, before);
    },
    goBack() {
      if (!open() || !state.can_go_back) return;
      halt();
      cancelGoBack();
      enter(goBackTo, { can_go_back: false });
    },
    stop() {
      halt();
      cancelGoBack();
      if (open()) change({ status: 'stopped', can_go_back: false });
    },
  };
}
