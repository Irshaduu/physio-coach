/** What the screens read. */
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newId } from '../id';
import {
  deleteWorkout,
  dismissProblem,
  goOnAsGuest,
  keepDraft,
  onLost,
  openPhone,
  readDraft,
  readList,
  readMe,
  STARTING_NUMBERS,
  saveMe,
  saveSettings,
  saveWorkout,
  signIn,
  signOut,
  useIsNew,
  useList,
  useMe,
  useNotSaved,
  useSending,
  useSessions,
  useSettings,
  useUndo,
  useWorkout,
} from '.';
import { FakeServer } from './fake-server';
import { db, openAgain } from './schema';
import { clearPhone } from './store';

afterEach(() => vi.useRealTimers());

it('updates by itself', async () => {
  await openPhone();
  const { result } = renderHook(() => ({
    list: useList(),
    me: useMe(),
    sending: useSending(),
    sessions: useSessions(),
    settings: useSettings(),
    undo: useUndo(),
    missing: useWorkout('nothing'),
  }));
  expect(result.current.list).toBeUndefined(); // still reading
  await waitFor(() =>
    expect(result.current).toMatchObject({ list: [], sessions: [], missing: null }),
  );

  const same = { id: newId(), name: 'Wrist curl', description: '', ...STARTING_NUMBERS };
  await act(() => saveWorkout(same));
  await act(() => saveSettings({ break_seconds: 15 }));
  await waitFor(() => expect(result.current.list).toHaveLength(1));
  await waitFor(() => expect(result.current.settings).toEqual({ break_seconds: 15 }));
  expect(result.current.sending.waiting).toBe(2);

  await act(() => deleteWorkout(same.id));
  await waitFor(() =>
    expect(result.current.undo).toEqual({ id: same.id, name: 'Wrist curl', mine: true }),
  );
  await waitFor(() => expect(result.current.list).toEqual([]));
});

it('says what the server refused', async () => {
  await openPhone();
  const change = { kind: 'photo' as const, id: 'x' };
  await db.problems.add({ change, name: 'Wrist curl', code: 'not_a_photo' });
  const { result } = renderHook(() => useSending());
  const problem = { kind: 'photo', name: 'Wrist curl' };
  await waitFor(() => expect(result.current.problems).toMatchObject([problem]));
  await act(() => dismissProblem(result.current.problems[0]?.id ?? 0));
  await waitFor(() => expect(result.current.problems).toEqual([]));
});

it('knows somebody new, until they have chosen, signed in or made something', async () => {
  new FakeServer().add('asha');
  await openPhone();
  const { result } = renderHook(() => useIsNew());
  const becomes = (is: boolean) => waitFor(() => expect(result.current).toBe(is));
  expect(result.current).toBeUndefined(); // still reading
  await becomes(true);
  await act(goOnAsGuest);
  await becomes(false);
  expect(await act(() => signIn('asha', 'right'))).toEqual({ ok: true });
  await becomes(false);
  expect(await act(() => signOut())).toEqual({ ok: true });
  await becomes(true); // the phone is as on its first day
  const mine = { id: newId(), name: 'Wrist curl', description: '', ...STARTING_NUMBERS };
  await act(() => saveWorkout(mine));
  await becomes(false);
});

it('never shows the next person what was still being read for the one before', async () => {
  await openPhone();
  let answer = () => {};
  vi.spyOn(db.settings, 'get').mockImplementationOnce(
    () =>
      new Promise((done) => {
        answer = () => done({ key: 'me', value: { name: 'Asha' } });
      }) as never,
  );
  const before = renderHook(useMe);
  await waitFor(() => expect(db.settings.get).toHaveBeenCalled());
  before.unmount();
  await clearPhone();
  answer();
  await act(async () => {});
  const { result } = renderHook(useMe);
  expect(result.current).toBeUndefined(); // still reading
});

describe('a phone that has cut the app off from its tables for a moment', () => {
  const lost = (name: string) => new DOMException('The connection was lost', name);

  /** The connection is gone, and the next times the browser cannot open the tables. */
  function cutOff(times: number, problem = lost('UnknownError')) {
    db.close({ disableAutoOpen: false }); // what Dexie does when it hears of it
    const open = indexedDB.open.bind(indexedDB);
    let left = times;
    vi.spyOn(indexedDB, 'open').mockImplementation((...names) => {
      if (left-- > 0) throw problem;
      return open(...names);
    });
  }

  it.each(['UnknownError', 'AbortError', 'DatabaseClosedError'])(
    'is asked again, and no screen breaks: %s',
    async (name) => {
      await openPhone();
      vi.spyOn(db.settings, 'get')
        .mockRejectedValueOnce(lost(name) as never)
        .mockRejectedValueOnce(lost(name) as never);
      const { result } = renderHook(useMe);
      await waitFor(() => expect(result.current?.is_guest).toBe(true));
      await act(() => saveMe({ name: 'Asha' })); // and it still hears of changes
      await waitFor(() => expect(result.current?.name).toBe('Asha'));
    },
  );

  it('saves what somebody does in that moment all the same, and does not call itself full', async () => {
    await openPhone();
    const { result } = renderHook(useNotSaved);
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
      throw lost('UnknownError');
    });
    await act(() =>
      saveWorkout({ id: 'mine', name: 'Curl', description: '', ...STARTING_NUMBERS }),
    );
    expect(put.mock.calls.length).toBeGreaterThan(1);
    expect((await readList()).map(({ workout }) => workout.name)).toEqual(['Curl']);
    expect(result.current).toBe(false);
  });

  it('finds what somebody has half typed all the same', async () => {
    const draft = { id: 'mine', name: 'After my operation', description: '', ...STARTING_NUMBERS };
    await keepDraft('new', draft, undefined);
    vi.spyOn(db.settings, 'get').mockRejectedValueOnce(lost('UnknownError') as never);
    expect((await readDraft('new'))?.draft.name).toBe('After my operation');
  });

  it('opens them again for what somebody saves, also when the browser could not at first', async () => {
    await openPhone();
    const { result } = renderHook(() => ({ me: useMe(), isNotSaved: useNotSaved() }));
    await waitFor(() => expect(result.current.me?.is_guest).toBe(true));
    cutOff(4); // Dexie tries so many times itself, and then never again
    await act(() => saveMe({ name: 'Asha' }));
    await waitFor(() => expect(result.current.me?.name).toBe('Asha'));
    expect(result.current.isNotSaved).toBe(false);
  });

  it.each([
    ['', lost('UnknownError'), 4],
    [', after another kind of mistake', lost('AbortError'), 1],
  ])('opens them again when the app opens%s', async (_, problem, times) => {
    cutOff(times, problem);
    await openPhone();
    expect((await readMe())?.is_guest).toBe(true);
  });

  it('opens them again for a screen', async () => {
    await openPhone();
    await saveWorkout({ id: 'mine', name: 'Curl', description: '', ...STARTING_NUMBERS });
    cutOff(6);
    const { result } = renderHook(() => ({ list: useList(), sessions: useSessions() }));
    await waitFor(() => expect(result.current).toMatchObject({ list: [{}], sessions: [] }));
  });

  it('tells the app once when only a new page gets them back, as on an iPhone up to iOS 26', async () => {
    await openPhone();
    const loadAgain = vi.fn();
    onLost(loadAgain);
    cutOff(6); // it can be tried again
    await readMe().catch(() => {});
    await openAgain();
    expect(loadAgain).not.toHaveBeenCalled();
    const words = 'Connection to Indexed Database server lost. Refresh the page to try again';
    cutOff(Number.POSITIVE_INFINITY, new DOMException(words, 'UnknownError'));
    renderHook(() => [useMe(), useList()]);
    await expect(saveMe({ name: 'Asha' })).rejects.toThrow(words);
    expect(loadAgain).toHaveBeenCalledTimes(1);
  });

  it('asks nothing more for a screen that was left before its answer came', async () => {
    await openPhone();
    let fail = () => {};
    const get = vi.spyOn(db.settings, 'get').mockImplementation(
      () =>
        new Promise((_, no) => {
          fail = () => no(lost('UnknownError'));
        }) as never,
    );
    const { unmount } = renderHook(useMe);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    unmount();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
    fail();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2)); // once more at once
    fail();
    await vi.advanceTimersByTimeAsync(5000);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('leaves on the screen what was there, until it answers again', async () => {
    await openPhone();
    const seen: unknown[] = [];
    const { result } = renderHook(() => {
      const me = useMe();
      seen.push(me?.name);
      return me;
    });
    await waitFor(() => expect(result.current?.name).toBe(''));
    const get = db.settings.get.bind(db.settings);
    vi.spyOn(db.settings, 'get')
      .mockImplementationOnce(get as never) // for saving
      .mockRejectedValueOnce(lost('UnknownError') as never) // and these for the screen
      .mockRejectedValueOnce(lost('UnknownError') as never);
    await act(() => saveMe({ name: 'Asha' }));
    await waitFor(() => expect(result.current?.name).toBe('Asha'));
    expect([...new Set(seen)]).toEqual([undefined, '', 'Asha']);
  });
});
