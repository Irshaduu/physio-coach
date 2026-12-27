import { act, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '../api/types';
import * as phone from '../db';
import type { Finish } from './finished';
import { address, fact, open, session, tap } from './test-tools';

/** What is different from a new guest on this phone. */
const changed = vi.hoisted((): { me: Partial<Me> } => ({ me: {} }));
vi.mock('../db', async (original) => {
  const real = await original<typeof phone>();
  return {
    ...real,
    useMe: () => {
      const me = real.useMe();
      return me && { ...me, ...changed.me };
    },
  };
});

const finish = (done: number, target = 20) =>
  open({ pathname: '/done', state: { done, target } satisfies Finish });

beforeEach(async () => {
  changed.me = {};
  await phone.openPhone();
});

describe('the end of a session', () => {
  it.each([
    [20, 20, 'All done. Well done!', 'You did 100% of your plan.'],
    [10, 20, 'Good work', 'You did 50% of your plan.'],
    [1, 400, 'Good work', 'You did 1% of your plan.'],
    [0, 20, 'Stopped', 'No time was finished. There is nothing to save.'],
  ])('after %i of %i times says "%s"', async (done, target, title, words) => {
    finish(done, target);
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeDefined();
    expect(screen.getByText(words)).toBeDefined();
    await tap('Done', 'link');
    expect(address()).toBe('/progress');
  });

  it('counts the times, and the days in a row', async () => {
    for (const ago of [0, 1, 2]) await session(ago, 18);
    finish(18);
    expect(await screen.findByText('times done')).toBeDefined();
    expect(fact('times done')).toBe('18');
    expect(fact('days in a row')).toBe('3');
  });

  it('counts one as one', async () => {
    await session(0, 1);
    finish(1);
    expect(await screen.findByText('time done')).toBeDefined();
    expect(fact('day in a row')).toBe('1');
  });

  it('counts nothing when nothing was done', async () => {
    await session(0, 20); // earlier today
    finish(0);
    await screen.findByRole('heading', { name: 'Stopped' });
    expect(screen.queryByRole('definition')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Save my progress' })).toBeNull();
  });

  it('claims nothing when the screen is opened by its address', async () => {
    open('/done');
    expect(await screen.findByRole('heading', { name: 'Good work' })).toBeDefined();
    expect(screen.queryByText(/%/)).toBeNull();
    expect(screen.queryByRole('definition')).toBeNull();
  });
});

it('offers a guest to save the progress, and nobody else', async () => {
  const guest = finish(20);
  await tap('Save my progress', 'link');
  expect(address()).toBe('/save');
  guest.unmount();
  changed.me = { is_guest: false, username: 'asha' };
  finish(20);
  await screen.findByRole('heading', { name: 'All done. Well done!' });
  expect(screen.queryByRole('link', { name: 'Save my progress' })).toBeNull();
});

it('offers the home screen on Android after a finished session', async () => {
  await session(0, 20);
  const prompt = vi.fn(async () => {});
  finish(20);
  act(() => {
    window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt }));
  });
  await tap('Put the app on my home screen');
  expect(prompt).toHaveBeenCalledOnce();
  expect(screen.queryByRole('button', { name: 'Put the app on my home screen' })).toBeNull();
});
