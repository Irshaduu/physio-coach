import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { locked } from './lock';

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const log: string[] = [];
const talk = (name: string, ms: number) => async () => {
  log.push(`${name} begins`);
  await wait(ms);
  log.push(`${name} ends`);
  return name;
};
const ONE_AFTER_THE_OTHER = ['one begins', 'one ends', 'two begins', 'two ends'];

beforeEach(() => {
  log.length = 0;
});

it('lets the conversations of a tab follow each other, also after one that failed', async () => {
  const failed = locked(() => Promise.reject(new Error('no answer')));
  const both = [locked(talk('one', 30)), locked(talk('two', 1))];
  await expect(failed).rejects.toThrow('no answer');
  expect(await Promise.all(both)).toEqual(['one', 'two']);
  expect(log).toEqual(ONE_AFTER_THE_OTHER);
});

describe('between two tabs', () => {
  /** Who talks now. Only who breaks the lock gets it before that one is ready. */
  let other: Promise<unknown>;
  const asked: LockOptions[] = [];
  const request = async (_: string, how: LockOptions, work: () => unknown) => {
    asked.push(how);
    const tooLong = new Promise((_, no) =>
      how.signal?.addEventListener('abort', () => no(how.signal?.reason)),
    );
    if (!how.steal) await Promise.race([other, tooLong]);
    return work();
  };
  const halfAMinute = new AbortController();

  beforeEach(() => {
    asked.length = 0;
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(halfAMinute.signal);
    Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true });
  });
  afterEach(() => void Reflect.deleteProperty(navigator, 'locks'));

  it('waits for the other one', async () => {
    other = talk('one', 30)();
    await locked(talk('two', 1));
    expect(log).toEqual(ONE_AFTER_THE_OTHER);
  });

  it('asks only once at a time, however long a conversation of its own takes', async () => {
    other = Promise.resolve();
    const both = [locked(talk('one', 30)), locked(talk('two', 1))];
    await wait(10);
    expect(asked).toHaveLength(1);
    await Promise.all(both);
    expect(log).toEqual(ONE_AFTER_THE_OTHER);
  });

  it('goes on without a tab that the phone has put to sleep in the middle of its own', async () => {
    other = new Promise(() => {});
    const mine = locked(talk('mine', 1));
    await wait(20);
    expect(log).toEqual([]);
    halfAMinute.abort(new DOMException('half a minute', 'TimeoutError'));
    expect(await mine).toBe('mine');
  });
});
