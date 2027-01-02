/** What the screens read. */
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { newId } from '../id';
import {
  deleteWorkout,
  dismissProblem,
  goOnAsGuest,
  openPhone,
  readList,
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
import { db } from './schema';
import { clearPhone } from './store';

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

  it.each(['UnknownError', 'AbortError', 'DatabaseClosedError'])(
    'is asked again, and no screen breaks: %s',
    async (name) => {
      await openPhone();
      vi.spyOn(db.settings, 'get').mockRejectedValueOnce(lost(name) as never);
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
      .mockRejectedValueOnce(lost('UnknownError') as never); // and this one for the screen
    await act(() => saveMe({ name: 'Asha' }));
    await waitFor(() => expect(result.current?.name).toBe('Asha'));
    expect([...new Set(seen)]).toEqual([undefined, '', 'Asha']);
  });
});
