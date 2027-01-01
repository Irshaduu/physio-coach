import { useSyncExternalStore } from 'react';

/** Dark, light, or as the phone is set. It belongs to the phone, and has to be known at once. */
export type Theme = 'dark' | 'light' | 'auto';

const KEY = 'physiocoach-theme';
const GROUND = { dark: '#07130f', light: '#f1f7f4' }; // as in index.css, for the phone's own bars
const listeners = new Set<() => void>();
const byPhone = window.matchMedia?.('(prefers-color-scheme: light)');

function read(): Theme {
  try {
    const kept = localStorage.getItem(KEY);
    if (kept === 'light' || kept === 'auto') return kept;
  } catch {
    // Some browsers keep nothing. Then it is dark.
  }
  return 'dark';
}

let theme = read();

function show(): void {
  const now = theme === 'auto' ? (byPhone?.matches ? 'light' : 'dark') : theme;
  document.documentElement.dataset.theme = now;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', GROUND[now]);
}

show();
byPhone?.addEventListener('change', show);

export function chooseTheme(next: Theme): void {
  theme = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // It holds until the app is closed.
  }
  show();
  for (const tell of listeners) tell();
}

function subscribe(tell: () => void): () => void {
  listeners.add(tell);
  return () => listeners.delete(tell);
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () => theme);
}
