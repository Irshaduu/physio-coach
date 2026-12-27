import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as coach from '../coach';
import { addReady, openPhone, saveMe } from '../db';
import { before, longDay, today } from '../text/dates';
import { en } from '../text/en';
import { ml } from '../text/ml';
import { shown } from './test-figure';
import { address, open, own, ready, session, tap, under } from './test-tools';

vi.mock('../coach');
vi.mock('../figure/living', () => import('./test-figure'));

const [chin, turn] = [ready('chin-tuck'), ready('neck-turn')];
const leftOpen = { workout_id: turn.id, name: turn.name, done: 7, target: 10 };
const clock = (day: number, hour: number) => vi.setSystemTime(new Date(2026, 11, day, hour, 30));

beforeEach(async () => {
  vi.mocked(coach.useOpenSession).mockReturnValue(null);
  vi.mocked(coach.useListMinutes).mockReturnValue(62);
  vi.mocked(coach.useRun).mockReturnValue(null);
  vi.useFakeTimers({ toFake: ['Date'] });
  clock(26, 10);
  await openPhone();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the greeting', () => {
  it.each([
    [3, 'Good evening, Asha'],
    [4, 'Good morning, Asha'],
    [11, 'Good morning, Asha'],
    [12, 'Good afternoon, Asha'],
    [16, 'Good afternoon, Asha'],
    [17, 'Good evening, Asha'],
  ])('after %i o’clock is "%s"', async (hour, words) => {
    clock(26, hour);
    await saveMe({ name: 'Asha' });
    await own('Wrist curl');
    open();
    expect(await screen.findByRole('heading', { level: 1, name: words })).toBeDefined();
  });

  it('is that of the next morning when the phone is taken up again', async () => {
    clock(26, 21);
    await saveMe({ name: 'Asha' });
    await own('Wrist curl');
    await session(0, 20);
    open();
    await screen.findByRole('heading', { level: 1, name: 'Good evening, Asha' });
    await under('1 of 1 session today');
    clock(27, 8);
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(screen.getByRole('heading', { level: 1, name: 'Good morning, Asha' })).toBeDefined();
    expect(screen.getByText(longDay('2026-12-27', 'en'))).toBeDefined();
    await under('0 of 1 session today');
  });

  it('goes without a name, and says which day it is', async () => {
    await own('Wrist curl');
    open();
    expect(await screen.findByRole('heading', { level: 1, name: 'Good morning' })).toBeDefined();
    expect(screen.getByText(longDay('2026-12-26', 'en'))).toBeDefined();
  });
});

it('changes the language with one tap, and back', async () => {
  await addReady([chin.id]);
  open();
  // The first one is that of the bar at the side of a computer.
  const button = async (name: string) =>
    (await screen.findAllByRole('button', { name })).at(-1) as HTMLElement;
  fireEvent.click(await button('മലയാളം'));
  expect(await screen.findByRole('heading', { name: ml.my_plan })).toBeDefined();
  expect((await button('English')).getAttribute('lang')).toBe('en');
  fireEvent.click(await button('English'));
  expect(await screen.findByRole('heading', { name: 'My plan' })).toBeDefined();
});

describe('what comes now', () => {
  it('is the first exercise, and starts with one tap', async () => {
    await addReady([chin.id, turn.id]);
    open();
    const now = await under('Your session');
    expect(now.getByText('2 exercises, about 62 min')).toBeDefined();
    expect(now.getByText(`Next: ${chin.name}`)).toBeDefined();
    expect(shown()).toBe('chin-tuck: show');
    await tap('Start');
    expect(coach.startSession).toHaveBeenCalledOnce();
    expect(coach.continueSession).not.toHaveBeenCalled();
    expect(address()).toBe('/go');
  });

  it('is the exercise where a session was left open', async () => {
    vi.mocked(coach.useOpenSession).mockReturnValue(leftOpen);
    await addReady([chin.id, turn.id]);
    open();
    await screen.findByRole('heading', { name: 'Go on where you stopped' });
    expect(shown()).toBe('neck-turn: show');
    await tap(`Continue ${turn.name} 7 of 10`);
    expect(coach.continueSession).toHaveBeenCalledOnce();
    expect(coach.startSession).not.toHaveBeenCalled();
    expect(address()).toBe('/go');
  });

  it('keeps an eye on Continue only, and not on what stands below it', async () => {
    const watched: Element[] = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe(what: Element) {
          watched.push(what);
        }
        disconnect() {}
      },
    );
    vi.mocked(coach.useOpenSession).mockReturnValue(leftOpen);
    await addReady([chin.id, turn.id]);
    open();
    await screen.findByRole('button', { name: 'Start from the beginning' });
    await waitFor(() => expect(watched).not.toEqual([]));
    expect(watched[0]?.querySelectorAll('button')).toHaveLength(1);
    expect(watched[0]?.textContent).toMatch(/^Continue/);
  });

  it('can start from the beginning instead', async () => {
    vi.mocked(coach.useOpenSession).mockReturnValue(leftOpen);
    await addReady([chin.id, turn.id]);
    open();
    await tap('Start from the beginning');
    expect(coach.startSession).toHaveBeenCalledOnce();
    expect(coach.continueSession).not.toHaveBeenCalled();
    expect(address()).toBe('/go');
  });

  it('can be continued when the plan is empty by now', async () => {
    vi.mocked(coach.useOpenSession).mockReturnValue(leftOpen);
    open();
    expect(await screen.findByRole('button', { name: /^Continue/ })).toBeDefined();
    expect(screen.queryByRole('button', { name: /^Start/ })).toBeNull();
    expect(screen.queryByText(/^0 exercises/)).toBeNull();
  });

  it('stays in reach wherever its button is, above the screen or below it', async () => {
    let scroll: ((seen: number) => void) | undefined;
    const watched = new Set<Element>();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(tell: (seen: object[]) => void) {
          scroll = (seen) => act(() => tell([{ intersectionRatio: seen }]));
        }
        observe(what: Element) {
          watched.add(what);
        }
        disconnect() {}
      },
    );
    await addReady([chin.id, turn.id]);
    open();
    const starts = () => screen.getAllByRole('button', { name: 'Start' }).length;
    await waitFor(() => expect(scroll).toBeDefined());
    scroll?.(0);
    expect(starts()).toBe(2);
    scroll?.(1);
    expect(starts()).toBe(1);
    scroll?.(0.5); // half behind the tabs, on a very small phone
    expect(starts()).toBe(2);
    expect([...watched].map((place) => place.textContent)).toEqual(['Start']);
  });
});

describe('the week', () => {
  const day = (ago: number) => longDay(before(today(), ago), 'en');

  it('has a ring for each of the last seven days, and says how many were in a row', async () => {
    await own('Wrist curl');
    for (const [ago, done] of [18, 20, 5].entries()) await session(ago, done);
    await session(4, 20);
    open();
    const week = await under('1 of 1 session today');
    expect(week.getAllByRole('listitem').map((each) => each.lastChild?.textContent)).toEqual([
      `${day(6)}: no session`,
      `${day(5)}: no session`,
      `${day(4)}: 100%`,
      `${day(3)}: no session`,
      `${day(2)}: 25%`,
      `${day(1)}: 100%`,
      `${day(0)}: 90%`,
    ]);
    await tap(/^3\s*days in a row$/, 'link');
    expect(address()).toBe('/progress');
  });

  it('counts today’s sessions against the goal', async () => {
    await own('Wrist curl');
    await saveMe({ daily_goal: 3 });
    await session(0, 20, { hour: 5, goal: 3 });
    open();
    const week = await under('1 of 3 sessions today');
    expect(week.getByText(`${day(0)}: 33%`)).toBeDefined();
    expect(week.queryByRole('link')).toBeNull(); // one day is not yet a row of days
  });

  it('keeps yesterday’s row until today is over', async () => {
    await own('Wrist curl');
    for (const ago of [1, 2]) await session(ago, 20);
    open();
    const week = await under('0 of 1 session today');
    expect(await week.findByRole('link', { name: /^2\s*days in a row$/ })).toBeDefined();
  });
});

it('gives another piece of advice every day', async () => {
  await own('Wrist curl');
  const heard = new Set<string>();
  for (let date = 20; date < 27; date++) {
    clock(date, 10);
    const today = open();
    await screen.findAllByRole('heading', { name: 'From your coach' });
    heard.add(en.tips.find((tip) => screen.queryAllByText(tip).length) ?? 'nothing');
    today.unmount();
  }
  expect([...heard].sort()).toEqual([...en.tips].sort());
});
