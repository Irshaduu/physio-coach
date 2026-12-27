import { act, renderHook, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  coach,
  countTo,
  db,
  front,
  MINUTE,
  pass,
  press,
  sessions,
  show,
  speaker,
} from './test-phone';

describe('starting', () => {
  it('unlocks the voice in the tap itself', async () => {
    const unlocked: number[] = [];
    await press(() => {
      coach.startSession();
      unlocked.push(speaker.unlock.mock.calls.length);
    });
    expect(unlocked).toEqual([1]);
  });

  it('makes one session of a double tap', async () => {
    const screen = show();
    act(() => {
      coach.startSession();
      coach.startSession();
    });
    await waitFor(() => expect(screen.current.run).not.toBeNull());
    act(() => coach.startSession());
    await pass(50);
    const intros = speaker.say.mock.calls.filter(([lines]) => lines[0]?.say === 'person');
    expect(intros).toHaveLength(1);
    expect(speaker.unlock).toHaveBeenCalledTimes(1);
  });

  it('shows the step, the words and the time left', async () => {
    let said = () => {};
    speaker.say.mockReturnValueOnce(new Promise((resolve) => (said = resolve)));
    speaker.say.mockReturnValueOnce(new Promise(() => {})); // still speaking
    const screen = await press(coach.startSession);
    expect(screen.current.run).toMatchObject({
      cue: { phase: 'intro', item: 0 },
      items: [{ name: 'Curl' }, { name: 'Stretch' }],
      spoken: expect.stringMatching(/^Asha\. Stop if .* physiotherapist\.$/),
    });
    said();
    await waitFor(() => expect(screen.current.run?.spoken).toBe('Exercise 1. Curl'));
    expect(screen.current.run?.seconds_left).toBeGreaterThan(90);
  });

  it('lets people hear the voice before, inside the tap', () => {
    coach.tryVoice();
    expect(speaker.unlock).toHaveBeenCalledTimes(1);
    expect(speaker.say).toHaveBeenCalledWith([{ say: 'phrase', id: 'last_relax' }]);
  });

  it('does not let people hear the voice into a session that goes on already', async () => {
    await press(coach.startSession);
    speaker.say.mockClear();
    speaker.unlock.mockClear();
    coach.tryVoice(); // the new speed was saved a moment too late
    expect(speaker.say).not.toHaveBeenCalled();
    expect(speaker.unlock).not.toHaveBeenCalled();
    act(() => coach.pause());
    coach.tryVoice();
    expect(speaker.say).toHaveBeenCalledOnce();
  });

  it('does nothing with an empty list', async () => {
    await db.deleteWorkout('id-Curl');
    await db.deleteWorkout('id-Stretch');
    const screen = show();
    act(() => coach.startSession());
    await pass(500);
    expect(screen.current.run).toBeNull();
  });
});

describe('leaving the screen', () => {
  it('pauses', async () => {
    const { unmount } = renderHook(() => coach.useRun());
    act(coach.startSession);
    await waitFor(() => expect(speaker.say).toHaveBeenCalled());
    unmount();
    const workouts = renderHook(() => coach.useOpenSession()).result;
    await waitFor(() =>
      expect(workouts.current).toEqual({
        ...{ workout_id: 'id-Curl', name: 'Curl' },
        ...{ done: 0, target: 10 },
      }),
    );
    const said = speaker.say.mock.calls.length;
    await pass(2000);
    expect(speaker.say).toHaveBeenCalledTimes(said);
  });

  it('also while it was starting', async () => {
    const screen = show();
    act(() => {
      coach.startSession();
      coach.pause(); // back, before the list was read
    });
    await waitFor(() => expect(screen.current.run?.state.status).toBe('paused'));
  });

  it('is not what React does when it checks a new screen twice', async () => {
    act(coach.startSession);
    const { result } = renderHook(() => coach.useRun(), { wrapper: StrictMode });
    await waitFor(() => expect(result.current?.state.status).toBe('running'));
    await pass(300);
    expect(result.current?.state.status).toBe('running');
  });
});

describe('to the end', () => {
  it('saves the session once, with every rep', async () => {
    const screen = await press(coach.startSession);
    for (let second = 0; second < 180; second++) await pass(1000);
    expect(screen.current.run?.state).toMatchObject({ status: 'finished', done: [10, 2] });
    expect(screen.current.open).toBeNull();
    expect(await sessions()).toMatchObject([
      { status: 'finished', done: 12, target: 12, daily_goal: 1 },
    ]);
    expect(await db.loadRun()).toBeNull();
    expect(await db.hasSessions()).toBe(true);
  }, 20_000);

  it('saves a stopped one with what was done, and keeps it for the last screen', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    act(() => coach.stop());
    expect(screen.current.run?.state).toMatchObject({ status: 'stopped', done: [2, 0] });
    expect(await sessions()).toMatchObject([{ status: 'stopped', done: 2, target: 12 }]);
  });

  it('saves nothing when not one rep was finished', async () => {
    await press(coach.startSession);
    act(() => coach.stop());
    await pass(100);
    expect(await sessions()).toEqual([]);
    expect(await db.loadRun()).toBeNull();
  });
});

describe('the phone', () => {
  it('pauses when it had stopped the app', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 1);
    vi.setSystemTime(Date.now() + 10_000);
    await pass(1000);
    expect(screen.current.run?.state).toMatchObject({ status: 'paused', away: true });
  });

  it('ends the session when it had stopped the app for more than an hour', async () => {
    const screen = await press(coach.startSession);
    await countTo(screen, 3);
    vi.setSystemTime(Date.now() + 61 * MINUTE);
    front();
    await waitFor(() => expect(screen.current.run?.state.status).toBe('stopped'));
    const [old] = await sessions();
    expect(old).toMatchObject({ status: 'stopped', done: 2 });
  });

  it('keeps the screen on while counting, and asks again when the app comes back', async () => {
    const release = vi.fn(async () => {});
    const request = vi.fn(async () => ({ released: false, release }));
    vi.stubGlobal('navigator', Object.assign(navigator, { wakeLock: { request } }));
    await press(coach.startSession);
    await pass(2000);
    expect(request).toHaveBeenCalledTimes(1);
    request.mockImplementation(async () => ({ released: true, release }));
    act(() => coach.pause());
    await pass(10);
    expect(release).toHaveBeenCalledTimes(1);
    act(() => coach.resume());
    await pass(10);
    front(); // the phone had let go of it
    expect(request).toHaveBeenCalledTimes(3);
    Reflect.deleteProperty(navigator, 'wakeLock');
    vi.unstubAllGlobals();
  });

  it('counts on when nothing can be saved', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const screen = await press(coach.startSession);
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('no room', 'QuotaExceededError');
    });
    await countTo(screen, 3);
    expect(screen.current.run?.state.done).toEqual([2, 0]);
    expect(log).toHaveBeenCalled();
  });
});

describe('what somebody has chosen', () => {
  const small = { description: '', reps: 2, hold_seconds: 1, rest_seconds: 0 };
  const curl = { ...small, id: 'id-Curl', name: 'Curl' };
  /** Goes on until the coach is in this phase, and gives back its first step. */
  const until = async (screen: ReturnType<typeof show>, phase: string) => {
    for (let step = 0; step < 600; step++) {
      const cue = screen.current.run?.cue;
      if (cue?.phase === phase) return cue;
      await pass(100);
    }
    throw new Error(`Never came to ${phase}`);
  };

  it('both sides: all times with one, then all with the other, and both count', async () => {
    await db.saveWorkout({ ...curl, both_sides: true });
    const screen = await press(coach.startSession);
    expect(await until(screen, 'switch')).toMatchObject({ item: 0, side: 2, done: 2 });
    expect(speaker.say).toHaveBeenLastCalledWith([{ say: 'phrase', id: 'other_side' }]);
    act(() => coach.pause());
    await waitFor(() => expect(screen.current.open).toMatchObject({ done: 2, target: 4 }));
    act(() => coach.resume());
    await until(screen, 'done');
    expect(await sessions()).toMatchObject([{ status: 'finished', done: 6, target: 6 }]);
  });

  it('Malayalam in the middle of a session: its sounds are fetched at once', async () => {
    const { loadFixedClips } = await import('../voice');
    const screen = await press(coach.startSession);
    vi.mocked(loadFixedClips).mockClear();
    await act(() => db.saveMe({ language: 'ml' }));
    await waitFor(() => expect(loadFixedClips).toHaveBeenCalledWith(['id-Curl', 'id-Stretch']));
    expect(screen.current.run?.state.status).toBe('running');
  });

  it('the rest between two exercises, which a session keeps until its end', async () => {
    await db.saveSettings({ break_seconds: 15 });
    await db.saveWorkout(curl);
    const screen = await press(coach.startSession);
    await countTo(screen, 2);
    act(() => coach.pause());
    await db.saveSettings({ break_seconds: 60 }); // for the next session
    act(() => coach.continueSession());
    expect(await until(screen, 'break')).toMatchObject({ item: 1, of: 15 });
  });

  it('an exercise that moves, which the coach does not tell to hold', async () => {
    const pump = db.READY.find(({ photo_url }) => photo_url?.includes('ankle-pump'));
    const id = pump?.id as string;
    await db.addReady([id], new Map([[id, { ...small, both_sides: false }]]));
    await db.moveWorkout(pump?.id as string, -1);
    await db.moveWorkout(pump?.id as string, -1);
    const screen = await press(coach.startSession);
    expect(await until(screen, 'hold')).toMatchObject({ say: [{ say: 'phrase', id: 'go' }] });
    expect(screen.current.run?.items[0]).toMatchObject({ name: pump?.name, moves: 'back' });
  });
});

it('knows how long the list takes, with its rests', async () => {
  const { result } = renderHook(() => coach.useListMinutes(db.useList()));
  expect(result.current).toBe(0);
  await waitFor(() => expect(result.current).toBe(2));
  for (const name of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']) {
    const numbers = { reps: 1, hold_seconds: 1, rest_seconds: 0 };
    await db.saveWorkout({ id: name, name, description: '', ...numbers });
  }
  await db.saveSettings({ break_seconds: 15 });
  await waitFor(() => expect(result.current).toBeLessThan(6));
  await db.saveSettings({ break_seconds: 60 }); // nine rests, so almost seven minutes more
  await waitFor(() => expect(result.current).toBeGreaterThan(9));
});

it('says and shows ready-made workouts in the user’s language', async () => {
  await db.saveMe({ language: 'ml' });
  await db.deleteWorkout('id-Curl');
  await db.deleteWorkout('id-Stretch');
  const ready = db.READY[0] as (typeof db.READY)[number];
  await db.addReady([ready.id]);
  speaker.say.mockResolvedValueOnce(); // the safety line
  speaker.say.mockReturnValueOnce(new Promise(() => {})); // still speaking
  const screen = await press(coach.startSession);
  await waitFor(() => expect(screen.current.run?.items[0]?.name).toBe(ready.name_ml));
  await waitFor(() => expect(screen.current.run?.spoken).toContain(ready.description_ml));
  await db.saveMe({ language: 'en' });
  await waitFor(() => expect(screen.current.run?.items[0]?.name).toBe(ready.name));
});
