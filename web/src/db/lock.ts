const LONGEST = 30_000; // a conversation takes a moment
let last: Promise<unknown> = Promise.resolve();

/**
 * One conversation with the server at a time, also with two tabs open. So an answer that is already
 * old can never hide a workout that was saved a moment ago.
 */
export function locked<T>(work: () => Promise<T>): Promise<T> {
  const talk = () => (navigator.locks ? amongTabs(work) : work()); // it is not there without https
  const next = last.then(talk, talk);
  last = next.catch(() => {});
  return next;
}

/** A phone can put the other tab to sleep in the middle of its conversation. Nobody waits for that. */
function amongTabs<T>(work: () => Promise<T>): Promise<T> {
  const ask = (how: LockOptions) =>
    navigator.locks.request('physiocoach-server', how, work) as Promise<T>;
  return ask({ signal: AbortSignal.timeout(LONGEST) }).catch((problem) => {
    if (problem?.name !== 'TimeoutError') throw problem;
    return ask({ steal: true });
  });
}
