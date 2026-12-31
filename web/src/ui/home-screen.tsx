import { useSyncExternalStore } from 'react';
import { useFinishedOnce, useMe } from '../db';
import { useText } from '../text';
import { Button } from './button';
import { Words } from './words';

/** Android's own question. Only Chrome sends this event, and only if the app is not installed. */
type InstallPrompt = Event & { prompt(): Promise<unknown> };

let prompt: InstallPrompt | null = null;
const listeners = new Set<() => void>();

function keep(next: InstallPrompt | null) {
  prompt = next;
  for (const tell of listeners) tell();
}

// It comes once, soon after the app opens, long before anybody sees the offer.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  keep(event as InstallPrompt);
});
window.addEventListener('appinstalled', () => keep(null));

function usePrompt() {
  return useSyncExternalStore(
    (tell) => {
      listeners.add(tell);
      return () => listeners.delete(tell);
    },
    () => prompt,
  );
}

const isIphone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1); // newer iPads
const isInstalled = () =>
  'standalone' in navigator && navigator.standalone === true
    ? true
    : (window.matchMedia?.('(display-mode: standalone)').matches ?? false);

/**
 * Android: from the first finished session on. iPhone: only with an account, because there the app
 * on the home screen starts empty and people have to sign in.
 */
export function HomeScreenOffer() {
  const text = useText();
  const me = useMe();
  const finished = useFinishedOnce();
  const android = usePrompt();

  if (!me || me.is_demo || isInstalled()) return null;
  if (android && finished) {
    const ask = () => {
      void android.prompt();
      keep(null); // it can be used only once
    };
    return (
      <Button look="second" onClick={ask}>
        {text.home_screen}
      </Button>
    );
  }
  if (isIphone() && !me.is_guest) {
    return (
      <div className="rounded-field bg-raised p-4 text-left">
        <p className="font-medium">{text.home_screen_iphone}</p>
        <p className="mt-1 text-soft">
          <Words>{text.home_screen_iphone_how}</Words>
        </p>
      </div>
    );
  }
  return null;
}
