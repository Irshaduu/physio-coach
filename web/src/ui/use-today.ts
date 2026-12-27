import { useSyncExternalStore } from 'react';
import { today } from '../text/dates';

/** People leave an app open for days. When they take up the phone again, it may be another day. */
function onFront(tell: () => void): () => void {
  document.addEventListener('visibilitychange', tell);
  return () => document.removeEventListener('visibilitychange', tell);
}

/** Today on this phone, as in Day.date. */
export const useToday = (): string => useSyncExternalStore(onFront, today);
export const useHour = (): number => useSyncExternalStore(onFront, () => new Date().getHours());
