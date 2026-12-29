/** What can be chosen in more than one place: in Me, on the first screen and during a session. */
import { saveMe } from '../db';
import { useLanguage, useText } from '../text';
import { chooseTheme, type Theme, useTheme } from '../theme';
import { Choice } from '../ui/choice';
import { LANGUAGES } from '../ui/language-button';

export function LanguageChoice({ quiet }: { quiet?: boolean }) {
  return (
    <Choice
      label={useText().language}
      quiet={quiet}
      value={useLanguage()}
      options={(['en', 'ml'] as const).map((value) => ({
        value,
        name: LANGUAGES[value],
        lang: value,
      }))}
      onChange={(language) => void saveMe({ language })}
    />
  );
}

export function LookChoice() {
  const text = useText();
  const names: Record<Theme, string> = {
    dark: text.look_dark,
    light: text.look_light,
    auto: text.look_auto,
  };
  return (
    <Choice
      label={text.look}
      value={useTheme()}
      options={(['dark', 'light', 'auto'] as const).map((value) => ({ value, name: names[value] }))}
      onChange={chooseTheme}
    />
  );
}
