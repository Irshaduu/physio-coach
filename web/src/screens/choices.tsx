/** What can be chosen in Me about the app itself. */
import { useText } from '../text';
import { chooseTheme, type Theme, useTheme } from '../theme';
import { Choice } from '../ui/choice';
import { Icon } from '../ui/icon';
import { LanguageButton } from '../ui/language-button';

export function LanguageChoice() {
  return (
    <div>
      <p className="mb-2 font-medium">{useText().language}</p>
      <LanguageButton className="w-full bg-ground/70 px-4 outline outline-line -outline-offset-1">
        <span className="ml-auto text-soft">
          <Icon name="down" size={20} />
        </span>
      </LanguageButton>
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
