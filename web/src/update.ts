import { registerSW } from 'virtual:pwa-register';
import { useSyncExternalStore } from 'react';

let waiting = false;
let tapped = false; // here, not in another tab
const listeners = new Set<() => void>();

/** Makes the app open without internet, and notices new versions. Nothing reloads by itself. */
const update = registerSW({
  onNeedRefresh() {
    waiting = true;
    for (const tell of listeners) tell();
  },
  onNeedReload() {
    waiting = false;
    for (const tell of listeners) tell();
    if (tapped) location.reload(); // another tab may be in the middle of a workout
  },
});

/** True while a new version waits. Me then shows "Update now". */
export function useUpdateWaiting(): boolean {
  return useSyncExternalStore(
    (tell) => {
      listeners.add(tell);
      return () => listeners.delete(tell);
    },
    () => waiting,
  );
}

/** Loads the new version. Only ever in answer to a tap. */
export function updateNow(): void {
  tapped = true;
  void update(true);
}
