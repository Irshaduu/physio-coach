const NAME = 'physiocoach-server';
const LONGEST = 30_000; // a conversation takes a moment
let last: Promise<unknown> = Promise.resolve();

/**
 * One conversation with the server at a time, also with two tabs open. So an answer that is already
 * old can never hide a workout that was saved a moment ago.
 */
export function locked<T>(work: () => Promise<T>): Promise<T> {
  if (navigator.locks) {
    const ask = (how: LockOptions) => navigator.locks.request(NAME, how, work) as Promise<T>;
    return ask({ signal: AbortSignal.timeout(LONGEST) }).catch((problem) => {
      if (problem?.name !== 'TimeoutError') throw problem;
      return ask({ steal: true }); // a phone may have put the other tab to sleep in the middle of its own
    });
  }
  const next = last.then(work, work); // without https there is no lock between tabs
  last = next.catch(() => {});
  return next;
}
