import { useId } from 'react';

type ChoiceProps<T> = {
  label: string;
  /** For screen readers only, when the place already says what it is about. */
  quiet?: boolean;
  value: T;
  options: { value: T; name: string; lang?: string }[];
  onChange: (value: T) => void;
};

/** One of a few, all in sight. */
export function Choice<T extends string | number>(props: ChoiceProps<T>) {
  const { label, quiet, value, options, onChange } = props;
  const name = useId();
  return (
    <fieldset>
      <legend className={quiet ? 'sr-only' : 'mb-2 font-semibold'}>{label}</legend>
      <div className="flex rounded-field bg-card p-1 not-roomy:flex-wrap">
        {options.map((option) => (
          <label
            key={option.value}
            lang={option.lang}
            className="relative grid min-h-12 flex-[1_1_5rem] cursor-pointer place-items-center rounded-field px-2.5 text-center font-semibold text-soft has-checked:bg-raised has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-green"
          >
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
