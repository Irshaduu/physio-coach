import { useEffect, useSyncExternalStore } from 'react';
import { useMe } from '../db';
import { isLanguage } from './languages';
import {
  fetchLanguage,
  isThere,
  type Language,
  onNewWords,
  phoneLanguage,
  type Texts,
  wordsOf,
} from './texts';

export {
  aboutOf,
  descriptionOf,
  fetchLanguage,
  type Language,
  nameOf,
  noteOf,
  type Texts,
  wordsOf,
} from './texts';

const KEY = 'physiocoach-language';

/**
 * The last known one, also from the last time the app was open: reading the phone's tables takes a
 * moment, and until then no screen should flash in the phone's own language.
 */
let last = kept();
/** The one that is on the screen: its words are there. */
let shown: Language = 'en';

function kept(): Language | undefined {
  try {
    const language = localStorage.getItem(KEY);
    if (isLanguage(language)) return language;
  } catch {
    // Some browsers keep nothing. Then it is that of the phone, for a moment.
  }
}

/** For the next time the app opens: in the same moment as the first text is shown in it. */
function keep(language: Language): void {
  last = language;
  try {
    localStorage.setItem(KEY, language);
  } catch {
    // As above.
  }
}

/** The one in which the app opens. */
export const firstLanguage = (): Language => last ?? phoneLanguage();

/**
 * The language of the screens: the one that somebody has chosen, on this phone or on another one with the
 * same account. Until its words are there, the app goes on in the one of before.
 */
export function useLanguage(): Language {
  const chosen = useMe()?.language;
  const wanted = isLanguage(chosen) ? chosen : firstLanguage();
  const isHere = useSyncExternalStore(onNewWords, () => isThere(wanted));
  useEffect(() => {
    if (!isHere) void fetchLanguage(wanted);
  }, [isHere, wanted]);
  if (isHere) {
    shown = wanted;
    if (wanted === chosen && wanted !== last) keep(wanted);
  }
  return shown;
}

/** The screen texts in the user's language: `const text = useText(); … {text.title_me}` */
export function useText(): Texts {
  return wordsOf(useLanguage()).screens;
}
