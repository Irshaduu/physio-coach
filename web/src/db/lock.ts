let last: Promise<unknown> = Promise.resolve();

/**
 * One conversation with the server at a time, also with two tabs open. So an answer that is already
 * old can never hide a workout that was saved a moment ago.
 */
export function locked<T>(work: () => Promise<T>): Promise<T> {
  if (navigator.locks) return navigator.locks.request('physiocoach-server', work) as Promise<T>;
  const next = last.then(work, work); // without https there is no lock between tabs
  last = next.catch(() => {});
  return next;
}
