const LONGEST = 30_000; // a conversation takes a moment
let last: Promise<unknown> = Promise.resolve();

/**
 * One conversation with the server at a time, also with two tabs open. So an answer that is already
 * old can never hide a workout that was saved a moment ago.
 *
 * A phone can put the other tab to sleep in the middle of its conversation. Then this fails after half
 * a minute, and nobody waits for ever. Nothing takes the other one's turn away: when it wakes up, it
 * would write its old answer over what was made meanwhile.
 */
export function locked<T>(work: () => Promise<T>): Promise<T> {
  const among = () =>
    navigator.locks.request('physiocoach-server', { signal: AbortSignal.timeout(LONGEST) }, work);
  const talk = () => (navigator.locks ? among() : work()) as Promise<T>; // not there without https
  const next = last.then(talk, talk);
  last = next.catch(() => {});
  return next;
}
