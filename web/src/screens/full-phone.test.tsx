import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addReady, openPhone } from '../db';
import { open, ready, tap, type } from './test-tools';

/** From now on the phone has no room for anything new. */
function fill() {
  const full = () => {
    throw new DOMException('no room', 'QuotaExceededError');
  };
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(full);
  vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(full);
}

// The test is about what the person reads, not about the error in the console.
const ignore = () => {};
beforeEach(async () => {
  process.on('unhandledRejection', ignore);
  await openPhone();
});
afterEach(() => {
  process.off('unhandledRejection', ignore);
});

describe('a phone without room', () => {
  it('says so when a new exercise does not fit', async () => {
    open('/new');
    await type('Name', 'Wrist curl');
    fill();
    await tap('Create');
    expect((await screen.findByRole('alert')).textContent).toMatch(/may be full/);
  });

  it('says so when a ready set does not fit', async () => {
    open('/exercises?part=balance');
    await screen.findByRole('button', { name: /^Add all/ });
    fill();
    await tap(/^Add all/);
    expect((await screen.findByRole('alert')).textContent).toMatch(/may be full/);
  });

  it('says so when a number of an exercise in the plan does not fit', async () => {
    const chin = ready('chin-tuck');
    await addReady([chin.id]);
    open(`/exercises/${chin.id}`);
    await screen.findByRole('button', { name: 'Times: more' });
    fill();
    await tap('Times: more');
    expect((await screen.findByRole('alert')).textContent).toMatch(/may be full/);
  });
});
