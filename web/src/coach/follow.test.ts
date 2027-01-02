/** What a waiting session makes of a plan that was changed meanwhile. */
import { describe, expect, it } from 'vitest';
import type { ListEntry } from '../db';
import type { Phase, Run } from '../engine';
import { followPlan } from './follow';
import { itemsOf, stepsOf } from './steps';

const BREAK = 10;
const entry = (name: string, more: Partial<ListEntry> = {}): ListEntry => ({
  workout: {
    ...{ id: name, name, description: '' },
    ...{ body_part: null, photo_url: null, mine: true, suggested: null },
  },
  ...{ reps: 4, hold_seconds: 3, rest_seconds: 2, both_sides: false, photo: null },
  ...more,
});
const [a, b, c] = [entry('a'), entry('b'), entry('c')];
const plan = [a, b, c];
const both = (more: Partial<ListEntry> = {}) => entry('a', { both_sides: true, ...more });

type Place = { of: string; phase: Phase; rep?: number; side?: 1 | 2; done: number[]; nth?: number };

/** A session with this list that waits at this place. */
function waiting(list: ListEntry[], { of, phase, rep = 0, side = 1, done, nth = 5 }: Place): Run {
  const run: Run = {
    ...{ phone_id: '', session_id: 's', started_at: '', last_active_at: '', utc_offset_minutes: 0 },
    ...{ items: itemsOf(list), done, nth, break_seconds: BREAK, index: 0 },
  };
  run.index = stepsOf(run).findIndex(
    (cue) =>
      run.items[cue.item]?.name === of &&
      cue.phase === phase &&
      cue.rep === rep &&
      cue.side === side,
  );
  expect(run.index).toBeGreaterThanOrEqual(0);
  return run;
}

/** What comes of it: every exercise with what is done of it, and where it goes on. */
function following(run: Run, list: ListEntry[], break_seconds = BREAK) {
  const next = followPlan(run, list, break_seconds);
  const cue = stepsOf(next)[next.index];
  const side = cue?.side === 2 ? ', side 2' : '';
  return {
    items: next.items.map((item, index) => {
      const all = item.both_sides ? `2x${item.reps}` : item.reps;
      return `${item.name} ${next.done[index]}/${all}`;
    }),
    goes_on: cue && `${next.items[cue.item]?.name} ${cue.phase} ${cue.rep}${side}`,
  };
}

describe('a waiting session', () => {
  it('stays as it is with the same plan, and begins the repetition again that was cut off', () => {
    expect(
      following(waiting(plan, { of: 'b', phase: 'hold', rep: 3, done: [4, 2, 0] }), plan),
    ).toEqual({
      items: ['a 4/4', 'b 2/4', 'c 0/4'],
      goes_on: 'b ready 3',
    });
  });

  it('gets what is new, and loses what is gone and has not begun', () => {
    const run = waiting(plan, { of: 'a', phase: 'hold', rep: 2, done: [1, 0, 0] });
    expect(following(run, [...plan, entry('d')])).toEqual({
      items: ['a 1/4', 'b 0/4', 'c 0/4', 'd 0/4'],
      goes_on: 'a ready 2',
    });
    expect(following(run, [a, c])).toEqual({ items: ['a 1/4', 'c 0/4'], goes_on: 'a ready 2' });
  });

  it('follows a new order, but what is over stays in front', () => {
    const run = waiting(plan, { of: 'b', phase: 'hold', rep: 1, done: [4, 0, 0] });
    expect(following(run, [c, b, a])).toEqual({
      items: ['a 4/4', 'b 0/4', 'c 0/4'],
      goes_on: 'b ready 1',
    });
    expect(following(run, [c, entry('d'), b, a])).toMatchObject({
      items: ['a 4/4', 'b 0/4', 'c 0/4', 'd 0/4'],
    });
  });

  it('rests as long between two exercises as somebody wants it now', () => {
    const run = waiting(plan, { of: 'a', phase: 'hold', rep: 2, done: [1, 0, 0] });
    const steps = stepsOf(followPlan(run, plan, 60));
    expect(steps.find(({ phase }) => phase === 'break')?.of).toBe(60);
  });

  it('of somebody new says the safety line again when it was cut off there', () => {
    const run = waiting(plan, { of: 'a', phase: 'intro', done: [0, 0, 0], nth: 0 });
    expect(followPlan(run, [...plan, entry('d')], BREAK).index).toBe(0);
  });

  it('of somebody new does not say hello a second time', () => {
    const run = {
      ...waiting(plan, { of: 'a', phase: 'intro', done: [0, 0, 0], nth: 0 }),
      index: 1,
    };
    expect(followPlan(run, plan, BREAK).index).toBe(1); // in the middle of the first description
    const next = followPlan(run, [b, c], BREAK);
    expect([next.index, next.items[0]?.name]).toEqual([1, 'b']); // also when that one is taken out
  });

  it('of everybody else goes on with the first exercise when the one before it is taken out', () => {
    const run = waiting(plan, { of: 'a', phase: 'ready', rep: 1, done: [0, 0, 0] });
    expect(following(run, [b, c]).goes_on).toBe('b intro 0');
  });
});

describe('the exercise that was going on', () => {
  const run = waiting(plan, { of: 'b', phase: 'hold', rep: 3, done: [4, 2, 0] });

  it('goes on with its new numbers', () => {
    expect(following(run, [a, entry('b', { reps: 8 }), c])).toEqual({
      items: ['a 4/4', 'b 2/8', 'c 0/4'],
      goes_on: 'b ready 3',
    });
    expect(following(run, [a, entry('b', { reps: 3 }), c]).goes_on).toBe('b ready 3');
  });

  it('is over when somebody wants no more times than were done', () => {
    expect(following(run, [a, entry('b', { reps: 2 }), c])).toEqual({
      items: ['a 4/4', 'b 2/2', 'c 0/4'],
      goes_on: 'c intro 0',
    });
    expect(following(run, [a, entry('b', { reps: 1 }), c]).items).toContain('b 2/2');
  });

  it('counts with what was done when it is taken out, and the next one begins', () => {
    expect(following(run, [a, c])).toEqual({
      items: ['a 4/4', 'b 2/2', 'c 0/4'],
      goes_on: 'c intro 0',
    });
  });

  it('leaves no trace when it is taken out before its first time', () => {
    const early = waiting(plan, { of: 'b', phase: 'intro', done: [4, 0, 0] });
    expect(following(early, [a, c])).toEqual({ items: ['a 4/4', 'c 0/4'], goes_on: 'c intro 0' });
  });
});

describe('both sides', () => {
  const run = waiting([both(), b], { of: 'a', phase: 'hold', rep: 2, side: 2, done: [5, 0] });

  it('goes on with the second side, also with other numbers', () => {
    expect(following(run, [both(), b])).toEqual({
      items: ['a 5/2x4', 'b 0/4'],
      goes_on: 'a ready 2, side 2',
    });
    expect(following(run, [both({ reps: 3 }), b]).goes_on).toBe('a ready 2, side 2');
  });

  it('gives the second side as many times as the first one had', () => {
    for (const reps of [3, 6]) {
      expect(following(run, [both({ reps }), b])).toEqual({
        items: ['a 5/2x4', 'b 0/4'],
        goes_on: 'a ready 2, side 2',
      });
    }
    expect(followPlan(run, [both({ hold_seconds: 9 }), b], BREAK).items[0]?.hold_seconds).toBe(9);
  });

  it('says again that it is the other side when it was cut off there', () => {
    const change = waiting([both(), b], { of: 'a', phase: 'switch', side: 2, done: [4, 0] });
    expect(following(change, [both(), b]).goes_on).toBe('a switch 0, side 2');
  });

  it('comes at once to the other side when the first one has had enough by now', () => {
    const first = waiting([both(), b], { of: 'a', phase: 'hold', rep: 4, done: [3, 0] });
    expect(following(first, [both({ reps: 2 }), b])).toEqual({
      items: ['a 3/2x2', 'b 0/4'],
      goes_on: 'a switch 0, side 2',
    });
  });

  it('can become one side in the middle, and the other way around', () => {
    expect(following(run, [entry('a', { reps: 9 }), b]).goes_on).toBe('a ready 6');
    expect(following(run, [a, b])).toMatchObject({
      items: ['a 5/5', 'b 0/4'],
      goes_on: 'b intro 0',
    });
    const one = waiting(plan, { of: 'a', phase: 'hold', rep: 3, done: [2, 0, 0] });
    expect(following(one, [both(), b, c])).toMatchObject({
      items: ['a 2/2x4', 'b 0/4', 'c 0/4'],
      goes_on: 'a ready 3',
    });
  });
});

describe('nothing that was done is lost', () => {
  it('when somebody had skipped the rest of an exercise', () => {
    const run = waiting(plan, { of: 'c', phase: 'hold', rep: 1, done: [2, 0, 0] });
    expect(following(run, plan).items).toEqual(['a 2/4', 'b 0/4', 'c 0/4']);
    expect(following(run, [c]).items).toEqual(['a 2/2', 'c 0/4']); // the other one was never done
  });

  it('when somebody had looked ahead, and gone back', () => {
    const run = waiting(plan, { of: 'a', phase: 'hold', rep: 2, done: [1, 3, 0] });
    expect(following(run, plan).items).toEqual(['a 1/4', 'b 3/4', 'c 0/4']);
    expect(following(run, [a, c])).toEqual({
      items: ['b 3/3', 'a 1/4', 'c 0/4'],
      goes_on: 'a ready 2',
    });
  });

  it('when the whole plan is taken out: the session is at its end', () => {
    const run = waiting(plan, { of: 'b', phase: 'hold', rep: 3, done: [4, 2, 0] });
    expect(following(run, [])).toEqual({ items: ['a 4/4', 'b 2/2'], goes_on: 'b done 0' });
  });

  it('but of nothing done nothing is left', () => {
    const run = waiting(plan, { of: 'a', phase: 'hold', rep: 1, done: [0, 0, 0] });
    expect(following(run, []).items).toEqual([]);
  });
});
