import { describe, expect, it } from 'vitest';
import type { SessionTotal } from '../api/types';
import { days, sessionScore, streak, summary } from '.';

const INDIA = 330;

/** A session that started at this time on the clock in the user's own country. */
function session(
  date: string,
  time: string,
  done: number,
  more: Partial<SessionTotal> = {},
): SessionTotal {
  const utc_offset_minutes = more.utc_offset_minutes ?? INDIA;
  const start = Date.parse(`${date}T${time}:00Z`) - utc_offset_minutes * 60_000;
  return {
    id: `${date} ${time}`,
    started_at: new Date(start).toISOString(),
    utc_offset_minutes,
    status: 'stopped',
    daily_goal: 3,
    done,
    target: 180,
    ...more,
  };
}

const scores = (sessions: SessionTotal[]) => days(sessions).map((day) => day.score);

describe('a session', () => {
  it('is the share done, rounded, and never more than 100', () => {
    expect(sessionScore({ done: 65, target: 180 })).toBe(36);
    expect(sessionScore({ done: 1, target: 180 })).toBe(1);
    expect(sessionScore({ done: 25, target: 20 })).toBe(100);
    expect(sessionScore({ done: 0, target: 0 })).toBe(0);
  });

  it('is never nothing when something was done, for the session and for its day', () => {
    expect(sessionScore({ done: 1, target: 250 })).toBe(1);
    expect(sessionScore({ done: 0, target: 250 })).toBe(0);
    for (const daily_goal of [1, 3] as const) {
      expect(scores([session('2026-12-26', '09:00', 1, { target: 250, daily_goal })])).toEqual([1]);
    }
  });

  it('rounds an exact half to the even number, as the old app did', () => {
    expect(sessionScore({ done: 1, target: 8 })).toBe(12); // 12.5
    expect(sessionScore({ done: 3, target: 8 })).toBe(38); // 37.5
  });
});

describe('the ten demo days', () => {
  // Reps done in the morning, afternoon and evening, and the day's score, from the old code.
  const OLD: [number, number, number, number][] = [
    [65, 67, 79, 39],
    [0, 68, 83, 28],
    [83, 85, 94, 48],
    [101, 104, 101, 57],
    [126, 115, 117, 66],
    [119, 130, 119, 68],
    [130, 144, 133, 75],
    [155, 148, 158, 85],
    [157, 164, 153, 88],
    [166, 169, 162, 92],
  ];
  const plan = OLD.flatMap(([morning, afternoon, evening], index) => {
    const date = `2026-12-${10 + index}`;
    return [
      ...(morning ? [session(date, '09:30', morning)] : []),
      session(date, '14:00', afternoon),
      session(date, '19:45', evening),
    ];
  });

  it('have the scores of the old code', () => {
    expect(scores(plan)).toEqual(OLD.map((day) => day[3]));
    expect(summary(days(plan))).toEqual({ active: 10, average: 65, good: 40 });
  });
});

describe('a day', () => {
  const DATE = '2026-12-26';

  it('counts the best of two sessions in one morning', () => {
    const [day] = days([session(DATE, '07:00', 180), session(DATE, '10:59', 90)]);
    expect(day).toMatchObject({ date: DATE, score: 33, goal: 3 });
    expect(day?.sessions).toHaveLength(2);
  });

  it('has its borders at 4, 11 and 18', () => {
    const all = ['03:59', '04:00', '10:59', '11:00', '17:59', '18:00', '23:59'];
    const alone = (time: string) => scores([session(DATE, time, 180)])[0];
    expect(all.map(alone)).toEqual([0, 33, 33, 33, 33, 33, 33]);
    const pair = (a: string, b: string) => scores([session(DATE, a, 180), session(DATE, b, 180)]);
    expect(pair('10:59', '11:00')).toEqual([67]);
    expect(pair('17:59', '18:00')).toEqual([67]);
    expect(pair('04:00', '10:59')).toEqual([33]);
  });

  it('asks for as many parts as the goal, and takes the best ones', () => {
    const day = (goal: 1 | 2 | 3) =>
      scores([
        session(DATE, '09:00', 90, { daily_goal: goal }),
        session(DATE, '14:00', 180, { daily_goal: goal }),
      ]);
    expect(day(1)).toEqual([100]);
    expect(day(2)).toEqual([75]);
    expect(day(3)).toEqual([50]);
  });

  it('rounds again after averaging', () => {
    const two = (first: number, second: number) =>
      scores([
        session(DATE, '09:00', first, { target: 100, daily_goal: 2 }),
        session(DATE, '14:00', second, { target: 100, daily_goal: 2 }),
      ]);
    expect(two(70, 71)).toEqual([70]); // 70.5
    expect(two(71, 72)).toEqual([72]); // 71.5
  });

  it('uses the goal of its last session', () => {
    const list = [
      session(DATE, '14:00', 180, { daily_goal: 1 }),
      session(DATE, '09:00', 180, { daily_goal: 3 }),
    ];
    expect(days(list)[0]).toMatchObject({ goal: 1, score: 100 });
    expect(list[0]?.daily_goal).toBe(1); // the list that came in keeps its order
  });

  it('is the date on the user’s own clock', () => {
    const early = session('2026-12-26', '04:30', 180, { daily_goal: 1 });
    expect(early.started_at).toBe('2026-12-25T23:00:00.000Z');
    expect(days([early])[0]).toMatchObject({ date: '2026-12-26', score: 100 });
    const west = session('2026-12-25', '20:00', 180, { utc_offset_minutes: -300, daily_goal: 1 });
    expect(days([early, west]).map((day) => day.date)).toEqual(['2026-12-25', '2026-12-26']);
  });
});

describe('days in a row', () => {
  const TODAY = '2026-03-02'; // the month before was a short one
  const last = (...ago: number[]) =>
    streak(
      ago.map((count) =>
        new Date(Date.parse(TODAY) - count * 86_400_000).toISOString().slice(0, 10),
      ),
      TODAY,
    );

  it('are counted back from today, in any order, until a day is missing', () => {
    expect(last(0)).toBe(1);
    expect(last(2, 0, 1)).toBe(3);
    expect(last(0, 1, 2, 4, 5, 6)).toBe(3);
  });

  it('are not over while today still has time', () => {
    expect(last(1, 2, 3)).toBe(3);
    expect(last(2, 3, 4)).toBe(0);
  });

  it('are none without a session, and two sessions of a day are one day', () => {
    expect(last()).toBe(0);
    expect(last(0, 0, 1)).toBe(2);
  });
});

describe('the summary', () => {
  it('of nothing is nothing', () => {
    expect(days([])).toEqual([]);
    expect(summary([])).toEqual({ active: 0, average: 0, good: 0 });
  });

  it('calls 70 a good day and 69 not', () => {
    const day = (date: string, done: number) =>
      session(date, '09:00', done, { target: 100, daily_goal: 1 });
    const list = days([day('2026-12-24', 70), day('2026-12-25', 69), day('2026-12-26', 100)]);
    expect(summary(list)).toEqual({ active: 3, average: 80, good: 67 });
  });
});
