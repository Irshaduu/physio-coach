import { useSyncExternalStore } from 'react';
import type { Me } from '../api/types';
import { saveMe, watchMe } from '../db';
import { isLanguage } from './languages';
import {
  fetchLanguage,
  keep,
  keepTapped,
  type Language,
  lastTapped,
  type Texts,
  wordsOf,
} from './texts';

export {
  aboutOf,
  descriptionOf,
  fetchLanguage,
  firstLanguage,
  type Language,
  nameOf,
  noteOf,
  type Texts,
  wordsOf,
} from './texts';

const AGAIN = 5000; // when the words did not come

/** The one on the screen. It stands only here, so all texts change in the same moment. */
let shown: Language = 'en';
/** The newest one that somebody wants. Until its words are there, the app goes on in the one of before. */
let wanted: Language = shown;
/** The one in the tables. */
let known: Language | undefined;
/** Tapped, and not in the tables yet. Until then they tell of the one before, and nobody listens. */
let unsaved: Language | undefined;
const listeners = new Set<() => void>();
let stop = () => {};

function show(language: Language): void {
  shown = language;
  document.documentElement.lang = language;
  keep(language); // in the same moment as the first text is shown in it
  for (const tell of listeners) tell();
}

/** Shows this language as soon as its words are there. Without internet that can be later. */
export async function openIn(language: Language): Promise<void> {
  wanted = language;
  const isHere = await fetchLanguage(language);
  if (wanted !== language) return; // somebody wants another one by now
  if (isHere) show(language);
  else setTimeout(() => wanted === language && openIn(language), AGAIN);
}

/**
 * Somebody has tapped on a language. The newest tap wins, whichever words come first. `onEnd` hears
 * whether they came, in the moment in which all texts change. If not, everything stays as it is.
 */
export async function chooseLanguage(
  language: Language,
  onEnd: (isHere: boolean) => void,
): Promise<void> {
  wanted = language;
  const isHere = await fetchLanguage(language);
  if (wanted !== language) return;
  onEnd(isHere);
  if (!isHere) return keepLanguage();
  show(language);
  unsaved = language;
  keepTapped(language);
  await saveTapped();
}

/** Call it also when the app opens: somebody may have closed it in the very moment of their tap. */
export async function saveTapped(): Promise<void> {
  unsaved ??= lastTapped();
  const language = unsaved;
  if (!language) return;
  try {
    await saveMe({ language });
  } catch {
    return; // a full phone: the app says so on every screen
  }
  known = language;
  if (unsaved !== language) return; // another one was tapped meanwhile
  unsaved = undefined;
  keepTapped(null);
}

/** What was tapped is not wanted any more. One from another phone may still be on its way. */
export function keepLanguage(): void {
  void openIn(unsaved ?? known ?? shown);
}

/** Somebody has chosen it in another tab, or on another phone with the same account. */
function follow(me: Me | undefined): void {
  const chosen = me?.language;
  if (unsaved || !isLanguage(chosen) || chosen === known) return;
  known = chosen;
  if (chosen !== wanted) void openIn(chosen);
}

function subscribe(tell: () => void): () => void {
  if (!listeners.size) {
    known = undefined;
    unsaved = lastTapped();
    stop = watchMe(follow);
  }
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
    if (!listeners.size) stop();
  };
}

/** The language of the screens. */
export const useLanguage = (): Language => useSyncExternalStore(subscribe, () => shown);

/** The screen texts in the user's language: `const text = useText(); … {text.title_me}` */
export const useText = (): Texts => wordsOf(useLanguage()).screens;
