/** Something that can be heard. `ended` always comes: false when nothing was heard. */
export type Playing = { ended: Promise<boolean>; stop(): void };

type End = (heard: boolean) => void;
type Limit = (ms: number, heard: () => boolean) => void;

/**
 * Starts a sound that cannot last longer than its limit. `start` gives back how to clean up, which
 * is done once: at the end, at the limit, or when it is stopped.
 */
export function playing(start: (end: End, limit: Limit) => () => void): Playing {
  let over = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cleanUp = () => {};
  let tell: End = () => {};
  const ended = new Promise<boolean>((resolve) => {
    tell = resolve;
  });
  const end: End = (heard) => {
    if (over) return;
    over = true;
    clearTimeout(timer);
    cleanUp();
    tell(heard);
  };
  const limit: Limit = (ms, heard) => {
    clearTimeout(timer);
    if (!over) timer = setTimeout(() => end(heard()), ms);
  };
  try {
    const clean = start(end, limit);
    if (over) clean();
    else cleanUp = clean;
  } catch {
    end(false);
  }
  return { ended, stop: () => end(true) };
}

/** Time to read what is on the screen. */
export function quiet(ms: number): Playing {
  return playing((_, limit) => {
    limit(ms, () => true);
    return () => {};
  });
}

/** The answer, or `instead` when it fails or takes too long. */
export function within<T>(ms: number, answer: Promise<T>, instead: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(instead), ms);
    answer
      .catch(() => instead)
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      });
  });
}
