import { useSyncExternalStore } from 'react';
import type { Me } from '../api/types';
import { saveMe, watchMe } from '../db';
import { isLanguage } from './languages';
import { fetchLanguage, keep, type Language, type Texts, wordsOf } from './texts';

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
/** The one in the tables. While this phone writes its own choice, they may still tell of the one before. */
let known: Language | undefined;
let saving = 0;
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
  saving++;
  await saveMe({ language }).then(
    () => {
      known = language;
    },
    () => {}, // a full phone: the app says so on every screen
  );
  saving--;
}

/** What was tapped is not wanted any more. */
export function keepLanguage(): void {
  wanted = shown;
}

/** Somebody has chosen it in another tab, or on another phone with the same account. */
function follow(me: Me | undefined): void {
  const chosen = me?.language;
  if (saving || !isLanguage(chosen) || chosen === known) return;
  known = chosen;
  if (chosen !== wanted) void openIn(chosen);
}

function subscribe(tell: () => void): () => void {
  if (!listeners.size) {
    known = undefined;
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
