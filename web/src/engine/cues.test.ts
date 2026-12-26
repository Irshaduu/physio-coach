import { describe, expect, it } from 'vitest';
import { lines, type Phrase, type PhraseId } from '../voice/lines';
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
const options: CueOptions = { breakSeconds: 60, firstSession: false, pick: () => 0 };

const words = (say: Line[]) =>
  say
    .map((line) => {
      if (line.say === 'phrase') return line.id;
      if (line.say === 'number') return line.n;
      return line.say === 'person' ? 'person' : `${line.say} of ${line.workout_id}`;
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

const encouragements = (items: Item[], pick: CueOptions['pick'] = () => 0) =>
  buildCues(items, { ...options, pick })
    .filter((cue) => cue.phase === 'ready' && cue.say.length === 3)
    .map((cue) => ({ rep: cue.rep, id: (cue.say[0] as { id: PhraseId }).id }));

describe('the steps of a session', () => {
  const example = [
    item('curl', { reps: 2, hold_seconds: 2, rest_seconds: 1 }),
    item('stretch', { reps: 1, hold_seconds: 1, rest_seconds: 0 }),
  ];

  it('are these 79 for two short workouts', () => {
    const cues = buildCues(example, options);
    const spoken = cues.filter((cue) => cue.wait === 'voice');
    expect([cues.length, spoken.length]).toEqual([79, 13]);
    expect(cues.map(short)).toEqual([
      'intro 0 0 0/0 voice | person, workout, 1, name of curl, description of curl',
      'ready 0 1 0/0 voice | rep, 1',
      'hold 0 1 0/2 voice | hold',
      'hold 0 1 1/2 clock | 1',
      'hold 0 1 2/2 clock | 2 | counts',
      'relax 0 1 0/1 voice | relax',
      'relax 0 1 1/1 clock',
      'ready 0 2 0/0 voice | rep, 2',
      'hold 0 2 0/2 voice | hold',
      'hold 0 2 1/2 clock | 1',
      'hold 0 2 2/2 clock | 2 | counts',
      'relax 0 2 0/0 voice | last_relax',
      'break 1 0 0/60 voice | rest, next_up, name of stretch',
      ...Array.from({ length: 60 }, (_, index) => `break 1 0 ${60 - index}/60 clock`),
      'intro 1 0 0/0 voice | workout, 2, name of stretch, description of stretch',
      'ready 1 1 0/0 voice | rep, 1',
      'hold 1 1 0/1 voice | hold',
      'hold 1 1 1/1 clock | 1 | counts',
      'relax 1 1 0/0 voice | last_relax',
      'done 1 0 0/0 voice | person, done',
    ]);
  });

  it('begin with the safety line only in the very first session', () => {
    const first = buildCues(example, { ...options, firstSession: true });
    expect(words(first[0]?.say ?? [])).toBe('person, safety');
    expect(words(first[1]?.say ?? [])).toMatch(/^workout, 1/);
    expect(first).toHaveLength(buildCues(example, options).length + 1);
    expect(first[skipFrom(first, 0)]).toMatchObject({ phase: 'intro', item: 1 });
  });

  it('say nothing about a workout without a description', () => {
    const [first] = buildCues([item('curl', { description: '' })], options);
    expect(words(first?.say ?? [])).toBe('person, workout, 1, name of curl');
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
    const said = cues.filter((cue) => cue.wait === 'voice').map((cue) => words(cue.say));
    expect(said.slice(1)).toEqual([
      'rep, 1',
      'hold',
      'relax',
      'rep, 2',
      'hold',
      'relax',
      'other_side',
      'rep, 1',
      'hold',
      'relax',
      'late_with_you, rep, 2', // the fourth time in all
      'hold',
      'last_relax',
      'person, done',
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

  it('gets its encouraging lines by the share of both sides', () => {
    const found = encouragements([{ ...both, reps: 10 }]).map(({ id }) => id.split('_')[0]);
    expect(found).toEqual(['early', 'early', 'middle', 'late', 'late']);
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

describe('encouraging lines', () => {
  it('come before every fourth rep and fit the share that is done', () => {
    const at = (reps: number) =>
      encouragements([item('curl', { reps })]).map(({ rep, id }) => `${rep} ${id.split('_')[0]}`);
    expect(at(20)).toEqual(['4 early', '8 early', '12 middle', '16 late', '20 late']);
    expect(at(40).slice(0, 5)).toEqual(['4 early', '8 early', '12 early', '16 early', '20 middle']);
    expect(at(3)).toEqual([]);
  });

  it('name the knee only for a knee workout', () => {
    const naming = (body_part: string | null) => {
      const heard = new Set<PhraseId>();
      for (let n = 0; n < 50; n++) {
        const list = [item('curl', { reps: 20, body_part })];
        for (const { id } of encouragements(list, (count) => n % count)) heard.add(id);
      }
      return [...heard].filter((id) => (lines[id] as Phrase).body_part).length;
    };
    expect(naming(null)).toBe(0);
    expect(naming('hand')).toBe(0);
    expect(naming('knee')).toBeGreaterThan(3);
  });

  it('never change the number of steps, whichever is chosen', () => {
    const list = [item('curl', { reps: 20, body_part: 'knee' })];
    const all = [0, 3, 9].map((n) => buildCues(list, { ...options, pick: () => n }));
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
    expect(secondsLeft(cues, cues.length - 1)).toBe(3); // the closing line, 7 words
    expect(secondsLeft(cues, second - 1) - secondsLeft(cues, second)).toBe(1);
    const plan = Array.from({ length: 9 }, (_, index) =>
      item(`${index}`, { reps: 20, hold_seconds: 10, rest_seconds: 5 }),
    );
    const minutes = secondsLeft(buildCues(plan, options), 0) / 60;
    expect(minutes).toBeGreaterThan(55);
    expect(minutes).toBeLessThan(66);
  });
});
