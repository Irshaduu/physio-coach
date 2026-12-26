import { act, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { coach, countTo, front, pass, press, sessions } from './test-phone';

it('saves a session that did not fit as soon as there is room again', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const full = () => {
    throw new DOMException('no room', 'QuotaExceededError');
  };
  const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(full);
  const add = vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(full);
  const screen = await press(coach.startSession);
  await countTo(screen, 3);
  await waitFor(() => expect(log).toHaveBeenCalledTimes(2)); // two reps that did not fit
  act(() => coach.stop());
  await waitFor(() => expect(add).toHaveBeenCalled()); // nor the session
  await pass(300);

  put.mockRestore(); // the person has deleted some videos and comes back
  add.mockRestore();
  front();
  await waitFor(async () => expect(await sessions()).toMatchObject([{ done: 2 }]));
});
