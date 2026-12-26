import { useMe } from '../db';
import { type Language, phoneLanguage, type Texts, texts } from './texts';

export { type Language, type Texts, workoutDescription, workoutName } from './texts';

export function useLanguage(): Language {
  return useMe()?.language ?? phoneLanguage();
}

/** The screen texts in the user's language: `const text = useText(); … {text.title_me}` */
export function useText(): Texts {
  return texts[useLanguage()];
}
