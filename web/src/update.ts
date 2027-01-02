import { registerSW } from 'virtual:pwa-register';
import { useSyncExternalStore } from 'react';
import { onLost } from './db';
import { TABS } from './ui/shell';

const HOUR = 60 * 60 * 1000;
const WRITING = 300; // what somebody has just typed is on the phone by then

let waiting = false;
let wanted = false; // here, not in another tab
let isLeftBehind = false; // another tab has taken it
let app: ServiceWorkerRegistration | undefined;
let asked = Date.now(); // the browser asks for a new version itself, but only when a page is opened
const listeners = new Set<() => void>();

/** Makes the app open without internet, and notices new versions. */
const update = registerSW({
  onRegisteredSW(_, registration) {
    app = registration;
  },
  onNeedRefresh() {
    waiting = true;
    for (const tell of listeners) tell();
    comeUnseen();
  },
  onNeedReload() {
    waiting = false;
    for (const tell of listeners) tell();
    if (wanted) return location.reload();
    isLeftBehind = true;
    comeUnseen(); // this tab may be in the middle of a session
  },
});

/**
 * A new version comes by itself while nobody looks: another app is in front, or the phone is locked. Who
 * comes back has it, and has lost nothing: a running session, a form and an open card are left alone.
 */
function comeUnseen(): void {
  const isSeen = document.visibilityState === 'visible';
  const isFree = TABS.includes(location.pathname) && !document.querySelector('dialog[open]');
  if (isSeen || !isFree) return;
  if (isLeftBehind) location.reload();
  else if (waiting) updateNow();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return void setTimeout(comeUnseen, WRITING);
  if (Date.now() - asked < HOUR) return;
  asked = Date.now(); // an app stays open for days
  app?.update().catch(() => {}); // without internet
});

const YOUNG = 10_000; // a page that is loaded again so soon would not be better off

/**
 * An iPhone up to iOS 26 that was asleep has cut the app off from its tables, and only a new page gets
 * them back. Until then nothing can be saved. A pause is on the phone, and so is what somebody has typed
 * into a form. Only a session that counts and an open card are left alone.
 */
onLost(function loadAgain() {
  const isBusy = location.pathname === '/go' || document.querySelector('dialog[open]');
  if (isBusy || performance.now() < YOUNG) setTimeout(loadAgain, 500);
  else location.reload();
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

export function updateNow(): void {
  wanted = true;
  void update(true);
}
