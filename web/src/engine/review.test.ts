import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildCues, createRunner, type Item, type RunState } from '.';

const item = (reps: number, hold_seconds: number, rest_seconds: number): Item => ({
  workout_id: `${reps}`,
  name: 'Curl',
  description: '',
  body_part: null,
  reps,
  hold_seconds,
  rest_seconds,
});

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('review: go back after a skip', () => {
  it('never counts the same rep twice', async () => {
    const cues = buildCues([item(3, 5, 1), item(2, 1, 0)], {
      breakSeconds: 60,
      firstSession: false,
      pick: () => 0,
    });
    let last: RunState | undefined;
    const runner = createRunner({
      cues,
      clock: {
        now: Date.now,
        after(ms, run) {
          const timer = setTimeout(run, ms);
          return () => clearTimeout(timer);
        },
      },
      speaker: { say: () => new Promise((end) => setTimeout(end, 1000)), silence() {} },
      onChange: (state) => {
        last = state;
      },
    });
    runner.start();
    await vi.advanceTimersByTimeAsync(4000);
    runner.skip();
    await vi.advanceTimersByTimeAsync(5500); // the first rep of the second workout is done
    expect(last).toMatchObject({ done: [0, 1], can_go_back: true });
    runner.goBack();
    await vi.advanceTimersByTimeAsync(200_000);
    expect(last).toMatchObject({ status: 'finished', done: [3, 2] });
  });
});
