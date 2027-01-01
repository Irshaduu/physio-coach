import { useState, useSyncExternalStore } from 'react';
import { useMe } from '../db';
import { fetchHelp, WhenThere } from '../screens/when-there';
import { useLanguage, useText } from '../text';
import { JessieCard } from './jessie-card';
import { Logo } from './logo';
import { Words } from './words';

/** The browser's own question. Only Chrome and its relatives send this, if the app is not installed. */
type InstallPrompt = Event & { prompt(): Promise<unknown> };

let prompt: InstallPrompt | null = null;
const listeners = new Set<() => void>();

function keep(next: InstallPrompt | null) {
  prompt = next;
  for (const tell of listeners) tell();
}

// It comes once, soon after the app opens, long before anybody sees the button.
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

/** A newer iPad says that it is a Mac. Inside another app there is no way to the home screen. */
function appleName(): 'iPhone' | 'iPad' | undefined {
  const { userAgent, maxTouchPoints } = navigator;
  if (!userAgent.includes('Safari')) return;
  if (userAgent.includes('iPhone')) return 'iPhone';
  const isIpad = userAgent.includes('Macintosh') && maxTouchPoints > 1;
  return isIpad || userAgent.includes('iPad') ? 'iPad' : undefined;
}

/** Since 17.2 an iPhone takes the sign-in along, also that of a guest. So the plan is there at once. */
function takesPlan(): boolean {
  const version = /(?:iPhone OS |CPU OS |Version\/)(\d+)[._](\d+)/.exec(navigator.userAgent);
  return Number(version?.[1]) * 100 + Number(version?.[2]) >= 1702;
}

const isInstalled = () =>
  'standalone' in navigator && navigator.standalone === true
    ? true
    : (window.matchMedia?.('(display-mode: standalone)').matches ?? false);

const LABELS = { browser: 'install', iPhone: 'install_iphone', iPad: 'install_ipad' } as const;

/** How this phone or computer takes the app, or nothing. */
export function useInstall(): keyof typeof LABELS | undefined {
  const me = useMe();
  const canAsk = !!usePrompt();
  if (!me || me.is_demo || isInstalled()) return;
  if (canAsk) return 'browser';
  return takesPlan() || !me.is_guest ? appleName() : undefined;
}

/** Puts the app on the home screen. An iPhone has no question for that, so Jessie shows how it is done. */
export function InstallButton({ className = '' }: { className?: string }) {
  const text = useText();
  const language = useLanguage();
  const way = useInstall();
  const [shows, setShows] = useState(false);
  if (!way) return null;
  const isApple = way !== 'browser';
  const label = text[LABELS[way]];
  const press = () => {
    if (isApple) return setShows(true);
    void prompt?.prompt();
    keep(null); // it can be used only once
  };
  return (
    <>
      <button
        type="button"
        aria-haspopup={isApple ? 'dialog' : undefined}
        onPointerEnter={() => isApple && void fetchHelp(language)}
        onClick={press}
        className={`flex min-h-12 flex-none items-center transition-transform duration-200 ease-out active:scale-95 ${className}`}
      >
        <span className="shines flex min-h-9 items-center gap-2 rounded-full bg-linear-to-b from-go/25 to-go/8 py-1 pr-3.5 pl-1.5 text-sm font-semibold outline outline-go/45 -outline-offset-1">
          <span className="grid size-6.5 flex-none place-items-center rounded-tick bg-ground">
            <Logo size={19} />
          </span>
          <Words>{label}</Words>
        </span>
      </button>
      {shows && isApple && (
        <JessieCard name={label} onClose={() => setShows(false)}>
          <WhenThere>
            {({ AppleSteps }, language) => (
              <AppleSteps language={language} takesPlan={takesPlan()} />
            )}
          </WhenThere>
        </JessieCard>
      )}
    </>
  );
}
