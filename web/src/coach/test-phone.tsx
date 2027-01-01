/** A phone for the tests of the coach. Import it first: it replaces the voice. */
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, vi } from 'vitest';
import type { Line } from '../engine';
import type { Words } from '../voice/text';

const speaker = vi.hoisted(() => ({
  words: (): Words => ({ language: 'en', items: [] }),
  say: vi.fn(
    (_lines: Line[]) => new Promise<void>((resolve) => setTimeout(resolve, 100)), // on the fake clock
  ),
  silence: vi.fn(),
  unlock: vi.fn(),
}));

export { speaker };

vi.mock('../voice', async (original) => ({
  ...(await original<typeof import('../voice')>()),
  createVoice: (words: () => Words) => Object.assign(speaker, { words }),
  loadSounds: vi.fn(),
}));

/** Everything the coach was asked to say so far, a text for each time. */
export async function said(): Promise<string[]> {
  const { textOf } = await import('../voice/text');
  return speaker.say.mock.calls.map(([lines]) =>
    lines.map((line) => textOf(line, speaker.words())).join(' '),
  );
}

export const MINUTE = 60_000;
export let db: typeof import('../db');
export let coach: typeof import('.');

/** One more tab, or the app opened again: its own memory, the same phone. */
export async function openTab() {
  vi.resetModules();
  db = await import('../db');
  coach = await import('.');
  return { db, coach };
}

/** The phone kills the app without a word, so nothing is left but what was saved before. */
export async function killApp() {
  const { look } = await import('./session');
  await look(); // whatever was on its way to the tables has arrived
  const saved = await db.loadRun();
  cleanup();
  await look(); // the old app has nothing more to save
  if (saved) await db.saveRun(saved);
  else await emptyPhone();
}

/** The run is gone from the tables, as after signing out in another tab. */
export async function emptyPhone() {
  const run = await db.loadRun();
  if (run) await db.endRun(run, null);
}

export const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** What the screens of this tab show. */
export function show() {
  const tab = coach;
  return renderHook(() => ({ run: tab.useRun(), open: tab.useOpenSession() })).result;
}
/** Pause, Stop, "End and save". */
export function end() {
  coach.pause();
  coach.stop();
}
export const front = () => act(() => void document.dispatchEvent(new Event('visibilitychange')));
export const sessions = async () => {
  const { result } = renderHook(() => db.useSessions());
  await waitFor(() => expect(result.current).toBeDefined());
  return result.current ?? [];
};

/** Presses Start or Continue, and waits for the first step. */
export async function press(start: () => unknown) {
  const screen = show();
  act(() => void start());
  await waitFor(() => expect(screen.current.run?.state.status).toBe('running'));
  return screen;
}

/** Counts until this rep of the first workout has begun its hold. */
export async function countTo(screen: ReturnType<typeof show>, rep: number, second = 1) {
  for (let step = 0; step < 2000; step++) {
    const cue = screen.current.run?.cue;
    if (cue?.phase === 'hold' && cue.rep === rep && cue.second === second) return;
    await pass(100);
  }
  throw new Error(`Never came to rep ${rep}`);
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 11, 26, 9));
  await openTab();
  await db.openPhone();
  await db.saveMe({ name: 'Asha' });
  for (const [name, reps] of [
    ['Curl', 10],
    ['Stretch', 2],
  ] as const) {
    const numbers = { reps, hold_seconds: 2, rest_seconds: 1 };
    await db.saveWorkout({ id: `id-${name}`, name, description: '', ...numbers });
  }
});

afterEach(async () => {
  vi.restoreAllMocks();
  act(end);
  // Its end has to be written down here. On a busy computer it came into the next test.
  await (await import('./session')).look();
  await waitFor(async () => expect(await db.loadRun()).toBeNull());
  vi.useRealTimers();
  vi.clearAllMocks();
});
