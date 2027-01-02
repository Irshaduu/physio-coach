import { useEffect, useState, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router';
import { isServerThere } from '../db';
import { useLanguage, useText } from '../text';
import { WITH_GOOGLE } from '../text/names';
import { leaveTo } from './leave';
import { useIsHere } from './use-leave';

const FROM = 'physiocoach-google-from';
const TO_LEAVE = 10_000; // then the browser has not left, and somebody may try again

function onLine(tell: () => void): () => void {
  window.addEventListener('online', tell);
  window.addEventListener('offline', tell);
  return () => {
    window.removeEventListener('online', tell);
    window.removeEventListener('offline', tell);
  };
}

/**
 * Inside Instagram and its like. Google signs nobody in there and shows an error page. An iPhone's home
 * screen does not call itself Safari either, but is none of them.
 */
function isInsideAnotherApp(): boolean {
  const { userAgent } = navigator;
  const isHome = 'standalone' in navigator && navigator.standalone === true;
  const isApple = /iPhone|iPad/.test(userAgent) && !userAgent.includes('Safari');
  return /; wv\)|FBA[NV]|Instagram/.test(userAgent) || (isApple && !isHome);
}

/** Whether Google can be offered: vite.config.ts says that the server has its keys, and there is internet. */
export function useGoogle(): boolean {
  const isOnline = useSyncExternalStore(onLine, () => navigator.onLine);
  return isOnline && document.documentElement.dataset.google === 'on' && !isInsideAnotherApp();
}

/** The screen on which somebody tapped Google's button. */
export function placeBeforeGoogle(): string {
  try {
    return sessionStorage.getItem(FROM) ?? '/';
  } catch {
    return '/'; // some browsers keep nothing
  }
}

/** Google's sign, white and its text as Google wants them. The browser goes there and comes back to /google. */
export function GoogleButton() {
  const text = useText();
  const language = useLanguage();
  const { pathname } = useLocation();
  const isHere = useIsHere();
  const [state, setState] = useState<'free' | 'busy' | 'missing'>('free');
  useEffect(() => {
    const reset = () => setState('free'); // back from Google, the page is there as it was left
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  const go = async () => {
    if (state === 'busy') return;
    setState('busy');
    try {
      if (pathname !== '/google') sessionStorage.setItem(FROM, pathname); // that is a second try
    } catch {
      // As above. Then the way back ends at Home.
    }
    // First a small question. Without an answer the browser would leave the app for an error page.
    const isThere = await isServerThere();
    if (!isHere()) return; // somebody has gone on without Google
    if (!isThere) return setState('missing');
    leaveTo(`/api/auth/google/start?language=${language}`);
    setTimeout(() => setState('free'), TO_LEAVE);
  };
  return (
    <>
      <button
        type="button"
        aria-disabled={state === 'busy'}
        onClick={() => void go()}
        className="flex min-h-15 w-full items-center justify-center gap-3 rounded-full bg-white px-6 py-2 text-lg font-semibold text-on-white outline outline-strong -outline-offset-1 transition-transform duration-200 ease-out active:scale-[.975] low:min-h-12"
      >
        <Sign />
        {state === 'busy' ? text.please_wait : <span lang="en">{WITH_GOOGLE}</span>}
      </button>
      {state === 'missing' && (
        <p role="alert" className="text-coral">
          {text.error_no_internet}
        </p>
      )}
    </>
  );
}

/** Its colours belong to Google and never change. */
function Sign() {
  return (
    <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true" className="flex-none">
      <path
        fill="#4285F4"
        d="M45.1 24.500c0-1.600-.1-3.100-.4-4.500H24v8.500h11.800a10.100 10.100 0 0 1-4.400 6.600v5.500h7.100c4.200-3.800 6.600-9.500 6.600-16.100z"
      />
      <path
        fill="#34A853"
        d="M24 46c5.900 0 10.900-2 14.500-5.400l-7.100-5.500a13.400 13.400 0 0 1-20-7H4.100v5.700A22 22 0 0 0 24 46z"
      />
      <path
        fill="#FBBC05"
        d="M11.400 28.100a13.200 13.200 0 0 1 0-8.300v-5.700H4.100a22 22 0 0 0 0 19.700z"
      />
      <path
        fill="#EA4335"
        d="M24 10.800c3.200 0 6.100 1.100 8.400 3.300l6.300-6.300A22 22 0 0 0 4.100 14.100l7.300 5.700A13.200 13.200 0 0 1 24 10.800z"
      />
    </svg>
  );
}
