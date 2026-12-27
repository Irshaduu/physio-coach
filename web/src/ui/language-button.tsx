import { saveMe } from '../db';
import { type Language, useLanguage } from '../text';
import { Icon } from './icon';

/** Each language in its own letters, so that people find theirs whatever the app speaks now. */
export const LANGUAGES: Record<Language, string> = { en: 'English', ml: 'മലയാളം' };

/** One tap to the other language. The button says the name of that one. */
export function LanguageButton({ className = '' }: { className?: string }) {
  const other = useLanguage() === 'en' ? 'ml' : 'en';
  return (
    <button
      type="button"
      lang={other}
      onClick={() => void saveMe({ language: other })}
      className={`flex min-h-12 items-center gap-2 rounded-full font-medium ${className}`}
    >
      <Icon name="language" size={20} />
      {LANGUAGES[other]}
    </button>
  );
}
