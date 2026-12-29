/** What the screens read. */
import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { newId } from '../id';
import { ml } from '../text/ml';
import {
  deleteWorkout,
  dismissProblem,
  goOnAsGuest,
  openPhone,
  STARTING_NUMBERS,
  saveMe,
  saveSettings,
  saveWorkout,
  signIn,
  signOut,
  useIsNew,
  useList,
  useMe,
  useSending,
  useSessions,
  useSettings,
  useUndo,
  useWorkout,
} from '.';
import { FakeServer } from './fake-server';
import { db } from './schema';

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

it('says what the server refused, in the right language', async () => {
  await openPhone();
  await saveMe({ language: 'ml' });
  const change = { kind: 'photo' as const, id: 'x' };
  await db.problems.add({ change, name: 'Wrist curl', code: 'not_a_photo' });
  const { result } = renderHook(() => useSending());
  const words = ml.problem_photo('Wrist curl');
  await waitFor(() => expect(result.current.problems[0]?.text).toBe(words));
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
