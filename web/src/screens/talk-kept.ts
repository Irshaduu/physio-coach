/**
 * The talk with Jessie, and a question that is half typed. Both stay as long as the app is open, also
 * while somebody exercises, until they go back to her greeting. For the next person they are gone.
 */
import { useSyncExternalStore } from 'react';
import { onForget } from '../db';
import type { Said } from './ask-ai';

let talk: Said[] = [];
const listeners = new Set<() => void>();
/** A tap beside the card shuts it, and with the keyboard open nearly everything is beside it. */
export const half = { typed: '' };

/** An answer can come when the card is shut already. */
export function changeTalk(change: (talk: Said[]) => Said[]): void {
  talk = change(talk);
  for (const tell of listeners) tell();
}

onForget(() => {
  half.typed = '';
  changeTalk(() => []);
});

function subscribe(tell: () => void): () => void {
  listeners.add(tell);
  return () => listeners.delete(tell);
}

export const useTalk = (): Said[] => useSyncExternalStore(subscribe, () => talk);
