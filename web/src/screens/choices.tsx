/** What can be chosen in Me about the app itself. */
import { useLanguage, useText } from '../text';
import { ALL, LANGUAGES } from '../text/languages';
import { chooseTheme, type Theme, useTheme } from '../theme';
import { Choice } from '../ui/choice';
import { useChooseLanguage } from '../ui/language-button';

export function LanguageChoice() {
  const text = useText();
  const { choose, failed } = useChooseLanguage();
  return (
    <div>
      <Choice
        label={text.language}
        value={useLanguage()}
        options={ALL.map((value) => ({ value, name: LANGUAGES[value].name, lang: value }))}
        onChange={(language) => void choose(language)}
      />
      {failed && (
        <p role="alert" className="mt-2 text-coral">
          {text.error_no_internet}
        </p>
      )}
    </div>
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
