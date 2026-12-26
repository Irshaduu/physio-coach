import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openPhone } from '../db';
import { open, tap, type } from './test-tools';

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
  it('says so when a new workout does not fit', async () => {
    open('/new');
    await type('Name', 'Wrist curl');
    fill();
    await tap('Create');
    expect((await screen.findByRole('alert')).textContent).toMatch(/may be full/);
  });

  it('says so when the ready knee plan does not fit', async () => {
    open('/');
    await screen.findByRole('button', { name: 'Use the ready knee plan' });
    fill();
    await tap('Use the ready knee plan');
    expect((await screen.findByRole('alert')).textContent).toMatch(/may be full/);
  });
});
