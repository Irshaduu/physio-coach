import { useMe } from '../db';
import { type Language, phoneLanguage, type Texts, texts } from './texts';

export {
  type Language,
  nameOf,
  type Texts,
  workoutDescription,
} from './texts';

const KEY = 'physiocoach-language';

/**
 * The last known one, also from the last time the app was open: reading the phone's tables takes a
 * moment, and until then no screen should flash in the phone's own language.
 */
let last = kept();

function kept(): Language | undefined {
  try {
    const language = localStorage.getItem(KEY);
    if (language === 'en' || language === 'ml') return language;
  } catch {
    // Some browsers keep nothing. Then it is that of the phone, for a moment.
  }
}

/** For the next time the app opens. */
export function keepLanguage(language: Language): void {
  try {
    localStorage.setItem(KEY, language);
  } catch {
    // As above.
  }
}

export function useLanguage(): Language {
  const language = useMe()?.language;
  if (language) last = language;
  return language ?? last ?? phoneLanguage();
}

/** The screen texts in the user's language: `const text = useText(); … {text.title_me}` */
export function useText(): Texts {
  return texts[useLanguage()];
}
