import { describe, expect, it } from 'vitest';
import { exercisesOf, SETS } from '../library';
import { lines, type Phrase, packs } from '../voice/lines';
import {
  buildCues,
  type Cue,
  type CueOptions,
  type Item,
  type Line,
  secondsLeft,
  skipFrom,
} from '.';

const item = (name: string, more: Partial<Item> = {}): Item => ({
  workout_id: name,
  name,
  description: `How to ${name}`,
  body_part: null,
  reps: 1,
  hold_seconds: 1,
  rest_seconds: 0,
  ...more,
});
/** Every pack of kind words begins with its first line in this session, and it is not the first one. */
const PLAIN = 144;
const options: CueOptions = { breakSeconds: 60, session: PLAIN };

const NAMES = new Map<Phrase, string>([
  ...Object.entries<Phrase>(lines).map(([id, line]) => [line, id] as const),
  ...Object.entries<Phrase[]>(packs).flatMap(([moment, pack]) =>
    pack.map((line, index) => [line, `${moment} ${index}`] as const),
  ),
]);
const words = (say: Line[]) =>
  say
    .map((line) => {
      if (line.say === 'phrase') return NAMES.get(line.phrase) + (line.shown ? '!' : '');
      if (line.say === 'nothing') return `${line.seconds} s of nothing`;
      if ('workout_id' in line) return `${line.say} of ${line.workout_id}`;
      return line.say === 'count' ? line.n : `${line.say} ${line.n}`;
    })
    .join(', ');

/** One step in one line: phase, workout, rep, second/of, goes on after, says, counts. */
const short = (cue: Cue) =>
  [
    `${cue.phase} ${cue.item} ${cue.rep} ${cue.second}/${cue.of} ${cue.wait}`,
    words(cue.say),
    cue.counts ? 'counts' : '',
  ]
    .filter(Boolean)
    .join(' | ');

const spoken = (cues: Cue[]) =>
  cues.filter((cue) => cue.wait === 'voice').map((cue) => words(cue.say));

describe('the steps of a session', () => {
  const example = [
    item('curl', { reps: 2, hold_seconds: 2, rest_seconds: 1 }),
    item('stretch', { reps: 1, hold_seconds: 1, rest_seconds: 0 }),
  ];

  it('are these 79 for two short workouts', () => {
    const cues = buildCues(example, options);
    expect([cues.length, spoken(cues).length]).toEqual([79, 13]);
    expect(cues.map(short)).toEqual([
      'intro 0 0 0/0 voice | start 0, exercise 1, name of curl, description of curl',
      'ready 0 1 0/0 voice | time 1',
      'hold 0 1 0/2 voice | hold',
      'hold 0 1 1/2 clock | 1',
      'hold 0 1 2/2 clock | 2 | counts',
      'relax 0 1 0/1 voice | relax',
      'relax 0 1 1/1 clock',
      'ready 0 2 0/0 voice | time 2',
      'hold 0 2 0/2 voice | hold',
      'hold 0 2 1/2 clock | 1',
      'hold 0 2 2/2 clock | 2 | counts',
      'relax 0 2 0/0 voice | relax, over 0!',
      'break 1 0 0/60 voice | next, name of stretch',
      ...Array.from({ length: 60 }, (_, index) => `break 1 0 ${60 - index}/60 clock`),
      'intro 1 0 0/0 voice | exercise 2, name of stretch, description of stretch',
      'ready 1 1 0/0 voice | time 1',
      'hold 1 1 0/1 voice | hold',
      'hold 1 1 1/1 clock | 1 | counts',
      'relax 1 1 0/0 voice | relax',
      'done 1 0 0/0 voice | end 0',
    ]);
  });

  it('begin with her name and the safety line only in the very first session', () => {
    const first = buildCues(example, { ...options, session: 0 });
    expect(words(first[0]?.say ?? [])).toBe('introduction!, safety');
    expect(words(first[1]?.say ?? [])).toMatch(/^exercise 1, name/);
    expect(first).toHaveLength(buildCues(example, options).length + 1);
    expect(first[skipFrom(first, 0)]).toMatchObject({ phase: 'intro', item: 1 });
  });

  it('say nothing about a workout without a description', () => {
    const [first] = buildCues([item('curl', { description: '' })], options);
    expect(words(first?.say ?? [])).toBe('start 0, exercise 1, name of curl');
  });

  it('never say what somebody typed: there is no sound of it', () => {
    const said = spoken(buildCues([item('curl'), item('mine', { own: true })], options));
    expect(said.filter((each) => each.includes('of mine'))).toEqual([]);
    expect(said).toContain('next, own');
    expect(said).toContain('exercise 2, own');
  });

  it('name only the tens after 20 in a long hold', () => {
    const said = buildCues([item('plank', { hold_seconds: 41 })], options)
      .filter((cue) => cue.phase === 'hold' && cue.wait === 'clock' && cue.say.length)
      .map((cue) => cue.second);
    expect(said).toEqual([...Array.from({ length: 20 }, (_, index) => index + 1), 30, 40]);
  });
});

describe('a workout for both sides', () => {
  const both = item('raise', { reps: 2, hold_seconds: 1, rest_seconds: 2, both_sides: true });

  it('does all times with one side, gives time to turn around, then the other side', () => {
    const cues = buildCues([both], options);
    expect(spoken(cues).slice(1)).toEqual([
      'time 1',
      'hold',
      'relax',
      'time 2',
      'hold',
      'relax',
      'other_side',
      'time 1',
      'hold',
      'relax',
      'time 2',
      'hold',
      'relax',
      'end 0',
    ]);
    expect(cues.filter((cue) => cue.phase === 'switch' && cue.wait === 'clock')).toHaveLength(5);
  });

  it('counts each side from one, and all times together', () => {
    const cues = buildCues([both], options);
    const finished = cues.filter((cue) => cue.counts);
    expect(finished.map(({ side, rep, done }) => [side, rep, done])).toEqual([
      [1, 1, 1],
      [1, 2, 2],
      [2, 1, 3],
      [2, 2, 4],
    ]);
    // Between two times nothing is lost, whatever the coach says or shows there.
    const done = cues.filter(({ phase }) => phase !== 'done').map((cue) => cue.done);
    expect(done).toEqual(done.toSorted((a, b) => a - b));
  });

  it('is skipped as a whole', () => {
    const cues = buildCues([both, item('curl')], options);
    const middle = cues.findIndex((cue) => cue.phase === 'hold');
    expect(cues[skipFrom(cues, middle)]).toMatchObject({ phase: 'intro', item: 1 });
  });
});

describe('a workout that moves', () => {
  const start = (moves: Item['moves']) =>
    buildCues([item('pump', { moves })], options).find((cue) => cue.phase === 'hold')?.say;

  it('says so instead of "Hold"', () => {
    expect(words(start('back') ?? [])).toBe('go');
    expect(words(start('round') ?? [])).toBe('go');
    expect(words(start('slow') ?? [])).toBe('slowly');
    expect(words(start(undefined) ?? [])).toBe('hold');
  });
});

describe('kind words', () => {
  const ready = (reps: number, more: Partial<Item> = {}) =>
    buildCues([item('curl', { reps, ...more })], options)
      .filter((cue) => cue.phase === 'ready' && cue.say.some((line) => 'shown' in line))
      .map((cue) => `${cue.side}.${cue.rep}: ${words(cue.say)}`);

  it('come when half is done, and before the last time', () => {
    expect(ready(10)).toEqual(['1.6: half 0!, time 6', '1.10: last_one!']);
    expect(ready(7)).toEqual(['1.4: half 0!, time 4', '1.7: last_one!']);
    expect(ready(6)).toEqual(['1.4: half 0!, time 4', '1.6: last_one!']);
  });

  it('are fewer for a short one, but never missing', () => {
    expect(ready(5)).toEqual(['1.5: last_one!']);
    expect(ready(3)).toEqual(['1.3: last_one!']);
    expect(ready(2)).toEqual([]); // "Number 2." says it all
  });

  it('are true on both sides', () => {
    expect(ready(10, { both_sides: true })).toEqual([
      '1.6: half 0!, time 6',
      '1.10: last_on_side!',
      '2.6: half 1!, time 6',
      '2.10: last_one!',
    ]);
  });

  /** The kind words of a whole session, without those that are the same every time. */
  const heard = (items: Item[], session: number) =>
    buildCues(items, { ...options, session })
      .flatMap(({ say }) => say)
      .flatMap((line) => (line.say === 'phrase' ? (NAMES.get(line.phrase) ?? '') : []))
      .filter((name) => / \d/.test(name));

  it('never come twice in one session, with every ready set', () => {
    for (const set of SETS) {
      const items = exercisesOf(set).map(({ id, suggested }) => item(id, suggested));
      for (let session = 1; session <= 20; session++) {
        const all = heard(items, session);
        expect(new Set(all).size, `${set.id}, session ${session}`).toBe(all.length);
      }
    }
  });

  it('are others in the next session, and each has its turn', () => {
    const plan = [item('a', { reps: 10 }), item('b', { reps: 10 }), item('c', { reps: 3 })];
    const all = Array.from({ length: 40 }, (_, session) => heard(plan, session + 1));
    for (const [index, now] of all.entries()) {
      expect(now[0]).not.toBe(all[index + 1]?.[0]); // the first words
      expect(now.at(-1)).not.toBe(all[index + 1]?.at(-1)); // the last ones
    }
    const every = Object.entries(packs).flatMap(([moment, pack]) =>
      moment === 'early' ? [] : pack.map((_, index) => `${moment} ${index}`),
    );
    expect(new Set(all.flat())).toEqual(new Set(every));
  });

  it('never change the number of steps', () => {
    const list = [item('curl', { reps: 20 })];
    const all = [1, 3, 9].map((session) => buildCues(list, { ...options, session }));
    expect(new Set(all.map((cues) => cues.length)).size).toBe(1);
  });
});

describe('finding the way', () => {
  const cues = buildCues([item('a', { reps: 2 }), item('b'), item('c')], options);
  const intros = cues.flatMap((cue, index) => (cue.phase === 'intro' ? [index] : []));
  const [, second, third] = intros as [number, number, number];

  it('skips to the next workout, also from the break before it, and at last to the end', () => {
    expect(skipFrom(cues, 0)).toBe(second);
    expect(skipFrom(cues, second - 30)).toBe(second);
    expect(skipFrom(cues, second)).toBe(third);
    expect(cues[skipFrom(cues, third + 1)]?.phase).toBe('done');
  });

  it('knows the time that is left', () => {
    expect(secondsLeft(cues, cues.length - 1)).toBe(2); // the closing line, 5 words
    expect(secondsLeft(cues, second - 1) - secondsLeft(cues, second)).toBe(1);
    const plan = Array.from({ length: 9 }, (_, index) =>
      item(`${index}`, { reps: 20, hold_seconds: 10, rest_seconds: 5 }),
    );
    const minutes = secondsLeft(buildCues(plan, options), 0) / 60;
    expect(minutes).toBeGreaterThan(55);
    expect(minutes).toBeLessThan(66);
  });
});
