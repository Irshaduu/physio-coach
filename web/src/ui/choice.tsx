import { useId } from 'react';
import { Words } from './words';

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
    <fieldset className="min-w-0">
      <legend className={quiet ? 'sr-only' : 'mb-2 font-medium wrap-anywhere'}>
        <Words>{label}</Words>
      </legend>
      <div className="flex rounded-full bg-ground/70 p-1 outline outline-line -outline-offset-1 not-roomy:flex-wrap">
        {options.map((option) => (
          <label
            key={option.value}
            lang={option.lang}
            className="relative grid min-h-12 min-w-0 flex-[1_1_4.5rem] cursor-pointer place-items-center rounded-full px-1 text-center font-medium text-soft wrap-anywhere max-[22rem]:px-0 max-[22rem]:text-sm sideways:px-0 has-checked:bg-raised has-checked:text-ink has-checked:shadow-card has-checked:outline-2 has-checked:outline-green has-checked:-outline-offset-2 has-focus-visible:outline-3 has-focus-visible:outline-green has-focus-visible:outline-offset-1"
          >
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.lang ? option.name : <Words>{option.name}</Words>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
