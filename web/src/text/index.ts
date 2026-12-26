import { useMe } from '../db';
import { type Language, phoneLanguage, type Texts, texts } from './texts';

export {
  exerciseName,
  type Language,
  type Texts,
  workoutDescription,
  workoutName,
} from './texts';

/** The last known one, so that a new screen does not flash in the phone's language first. */
let last: Language | undefined;

export function useLanguage(): Language {
  const language = useMe()?.language;
  if (language) last = language;
  return language ?? last ?? phoneLanguage();
}

/** The screen texts in the user's language: `const text = useText(); … {text.title_me}` */
export function useText(): Texts {
  return texts[useLanguage()];
}
