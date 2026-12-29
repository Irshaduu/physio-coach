import { beforeEach, describe, expect, it } from 'vitest';
import { lines, packs } from '../voice/lines';
import { buildCues, createRunner, type Item, type Line, type Phase, type RunState } from '.';

/** A clock that stands still until a test moves it. */
function fakeClock() {
  let time = 1_000_000;
  let timers: { at: number; run: () => void }[] = [];
  const settle = async () => {
    for (let turn = 0; turn < 5; turn++) await Promise.resolve();
  };
  return {
    now: () => time,
    after(ms: number, run: () => void) {
      const timer = { at: time + ms, run };
      timers.push(timer);
      return () => {
        timers = timers.filter((each) => each !== timer);
      };
    },
    waiting: () => timers.length,
    /** The phone sleeps: time passes and nothing runs. */
    sleep(ms: number) {
      time += ms;
    },
    async pass(ms: number) {
      const end = time + ms;
      await settle();
      for (;;) {
        const next = timers.filter((timer) => timer.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!next) break;
        timers = timers.filter((each) => each !== next);
        time = Math.max(time, next.at);
        next.run();
        await settle();
      }
      time = end;
    },
  };
}

const item = (reps: number, hold_seconds: number, rest_seconds: number): Item => ({
  workout_id: `${reps}`,
  name: 'Curl',
  description: '',
  body_part: null,
  reps,
  hold_seconds,
  rest_seconds,
});

const LIST = [item(20, 10, 5), item(2, 2, 1)];
const cues = buildCues(LIST, { breakSeconds: 60, session: 144 });

let clock: ReturnType<typeof fakeClock>;
let speech: number; // how long every spoken step takes
let said: Line[][];
let silenced: number;
let seen: { at: number; state: RunState }[];
let runner: ReturnType<typeof createRunner>;

const last = () => seen.at(-1)?.state as RunState;
const cue = () => cues[last().index];
const find = (phase: Phase, rep: number, second = 0, of = 0) =>
  cues.findIndex(
    (each) =>
      each.phase === phase && each.rep === rep && each.second === second && each.item === of,
  );
const from = (index: number, done = [0, 0]) => runner.start({ index, done });

beforeEach(() => {
  clock = fakeClock();
  speech = 2000;
  said = [];
  silenced = 0;
  seen = [];
  runner = createRunner({
    cues,
    clock,
    speaker: {
      say(lines) {
        said.push(lines);
        return new Promise((resolve) => clock.after(speech, resolve));
      },
      silence() {
        silenced++;
      },
    },
    onChange: (state) => seen.push({ at: clock.now(), state }),
  });
});

describe('counting', () => {
  /** From the first second of the hold to "Relax". */
  const holdTime = () => {
    const at = (index: number) => seen.findLast((each) => each.state.index === index)?.at ?? 0;
    return at(find('relax', 1)) - at(find('hold', 1, 1));
  };

  it('takes 10,000 ms for ten seconds, also after speech', async () => {
    from(find('hold', 1));
    await clock.pass(2000 + 10_000);
    expect(cue()).toMatchObject({ phase: 'relax', second: 0 });
    expect(holdTime()).toBe(10_000);
  });

  it('makes up for timers that come a little late', async () => {
    const exact = clock.after;
    clock.after = (ms, run) => exact(ms + 40, run);
    from(find('hold', 1, 1));
    await clock.pass(11_000);
    expect(holdTime()).toBe(10_040);
  });

  it('starts a fresh second after a pause', async () => {
    from(find('hold', 1, 1));
    await clock.pass(4500);
    expect(cue()?.second).toBe(5);
    runner.pause();
    await clock.pass(30_000);
    expect(last()).toMatchObject({ status: 'paused', away: false, done: [0, 0] });
    from(last().index);
    await clock.pass(5999);
    expect(cue()?.second).toBe(10);
    await clock.pass(1);
    expect(cue()?.phase).toBe('relax');
  });

  it('goes on when the phone’s clock is set back', async () => {
    from(find('hold', 1, 1));
    await clock.pass(2500);
    clock.sleep(-3_600_000);
    await clock.pass(3_600_000 + 20_000);
    expect(last().index).toBeGreaterThan(find('hold', 1, 10));
  });

  it('counts a rep when its hold ends, not before', async () => {
    from(find('hold', 1, 10));
    await clock.pass(999);
    expect(last().done).toEqual([0, 0]);
    await clock.pass(1);
    expect(last().done).toEqual([1, 0]);
  });

  it('runs from the first step to the last without a touch', async () => {
    speech = 0;
    runner.start();
    await clock.pass(20 * 15_000 + 60_000 + 10_000);
    expect(last()).toMatchObject({ status: 'finished', done: [20, 2], index: cues.length - 1 });
    expect(said.at(-1)).toEqual([{ say: 'phrase', phrase: packs.end[0] }]);
    expect(clock.waiting()).toBe(0);
  });
});

describe('a pause', () => {
  it.each([
    ['intro', find('intro', 0)],
    ['ready', find('ready', 3)],
    ['hold, spoken', find('hold', 3)],
    ['hold, counting', find('hold', 3, 4)],
    ['relax, spoken', find('relax', 3)],
    ['relax, counting', find('relax', 3, 2)],
    ['break, spoken', find('break', 0, 0, 1)],
    ['break, counting', find('break', 0, 30, 1)],
  ])('stops at once, and the same step can begin again: %s', async (_, index) => {
    from(index, [2, 0]);
    await clock.pass(500);
    const before = said.length;
    runner.pause();
    expect(silenced).toBe(2); // at the start, and now
    await clock.pass(20_000); // the old voice and the old timer come to nothing
    expect(last()).toMatchObject({ status: 'paused', index, done: [2, 0] });
    expect(clock.waiting()).toBe(0);

    from(index, [2, 0]);
    expect(last()).toMatchObject({ status: 'running', index });
    expect(said.length - before).toBe(cues[index]?.say.length ? 1 : 0);
    await clock.pass(cues[index]?.wait === 'voice' ? speech : 1000);
    expect(last().index).toBe(index + 1);
  });
});

describe('skip and go back', () => {
  it('keeps 5 of 20 when the rest is skipped', async () => {
    from(find('ready', 6), [5, 0]);
    await clock.pass(5500);
    runner.skip();
    expect(last()).toMatchObject({
      index: find('intro', 0, 0, 1),
      done: [5, 0],
      can_go_back: true,
      status: 'running',
    });
  });

  it('starts the next workout at once during a break', () => {
    from(find('break', 0, 30, 1), [20, 0]);
    runner.skip();
    expect(last().index).toBe(find('intro', 0, 0, 1));
    expect(said.at(-1)).toEqual(cue()?.say);
  });

  it('says something first when it is asked to, and then the step', () => {
    runner.start({ index: find('ready', 6), done: [5, 0] }, [
      { say: 'phrase', phrase: lines.again },
    ]);
    expect(said.at(-1)).toEqual([
      { say: 'phrase', phrase: lines.again },
      { say: 'time', n: 6 },
    ]);
  });

  it('has a kind word for a workout that was left out', () => {
    from(find('ready', 6), [5, 0]);
    runner.skip();
    expect(said.at(-1)).toEqual([{ say: 'phrase', phrase: lines.skipped }, ...(cue()?.say ?? [])]);
  });

  it('goes back to the step before the skip', async () => {
    from(find('hold', 6, 4), [5, 0]);
    runner.skip();
    await clock.pass(5000);
    runner.goBack();
    expect(last()).toMatchObject({ index: find('hold', 6, 4), done: [5, 0], can_go_back: false });
    await clock.pass(7000);
    expect(last()).toMatchObject({ done: [6, 0], can_go_back: false });
  });

  it('never counts a rep twice, however often somebody goes back', async () => {
    speech = 1000;
    from(find('ready', 6), [5, 0]);
    runner.skip();
    await clock.pass(5500); // the first rep of the next workout is done
    expect(last()).toMatchObject({ done: [5, 1], can_go_back: true });
    runner.goBack();
    await clock.pass(600_000);
    expect(last()).toMatchObject({ status: 'finished', done: [20, 2] });
  });

  it('offers it for six seconds, and not after the end', async () => {
    from(find('hold', 6, 4));
    runner.skip();
    await clock.pass(5999);
    expect(last().can_go_back).toBe(true);
    await clock.pass(1);
    expect(last().can_go_back).toBe(false);
    const { index } = last();
    runner.goBack();
    expect(last().index).toBe(index);

    runner.skip(); // the last workout
    expect(last()).toMatchObject({ status: 'finished', can_go_back: false });
    runner.goBack();
    expect(last().status).toBe('finished');
  });

  it('goes on by itself when it was paused', () => {
    from(find('hold', 6, 4));
    runner.pause();
    runner.skip();
    expect(last().status).toBe('running');
  });
});

describe('stop', () => {
  it('during speech ends everything', async () => {
    from(find('ready', 4), [3, 0]);
    await clock.pass(500);
    runner.stop();
    const changes = seen.length;
    expect(last()).toMatchObject({ status: 'stopped', done: [3, 0] });
    await clock.pass(60_000);
    runner.pause();
    runner.skip();
    runner.goBack();
    expect(seen).toHaveLength(changes);
    expect(clock.waiting()).toBe(0);
  });
});

describe('a phone that stopped the app', () => {
  it.each([
    ['counting', find('hold', 3, 4)],
    ['speaking', find('ready', 3)],
  ])('is paused on return: %s', async (_, index) => {
    from(index);
    await clock.pass(500);
    clock.sleep(5000);
    await clock.pass(0);
    expect(last()).toMatchObject({ status: 'paused', away: true, index });
    from(index);
    expect(last()).toMatchObject({ status: 'running', away: false, index });
  });

  it('goes on after a short stop', async () => {
    from(find('hold', 3, 4));
    clock.sleep(3500);
    await clock.pass(0);
    expect(last().status).toBe('running');
  });

  it('is not mistaken for a long description', async () => {
    speech = 30_000;
    from(find('intro', 0));
    await clock.pass(30_000);
    expect(last()).toMatchObject({ status: 'running', index: 1 });
  });
});
