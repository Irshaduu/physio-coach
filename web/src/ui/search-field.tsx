import { FIELD } from './field';
import { Icon } from './icon';

type SearchFieldProps = {
  /** For screen readers. */
  name: string;
  example: string;
  typed: string;
  onType: (words: string) => void;
};

/** A field that answers while somebody types, so Enter only puts the keyboard of a phone away. */
export function SearchField({ name, example, typed, onType }: SearchFieldProps) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-soft">
        <Icon name="search" />
      </span>
      <input
        type="search"
        aria-label={name}
        value={typed}
        placeholder={example}
        enterKeyHint="search"
        autoComplete="off"
        onChange={(event) => onType(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        className={`${FIELD} rounded-full! pl-12`}
      />
    </div>
  );
}
