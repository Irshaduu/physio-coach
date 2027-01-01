import { useId, useState } from 'react';
import { useText } from '../text';
import { Icon, type IconName } from './icon';

type NumberStepperProps = {
  label: string;
  /** After the number: "s". */
  unit?: string;
  icon?: IconName;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
};

/** Less and more by tapping, or any number by typing. It never gives back a number out of range. */
export function NumberStepper(props: NumberStepperProps) {
  const { label, unit, icon, value, min, max, onChange } = props;
  const text = useText();
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null); // only while typing
  const change = (next: number) => onChange(Math.min(max, Math.max(min, next)));
  const step = (by: 1 | -1) => {
    setTyped(null);
    change(value + by);
  };
  const button =
    'grid size-12 flex-none place-items-center rounded-full bg-raised text-ink outline outline-line -outline-offset-1 transition-transform duration-200 ease-out active:scale-90 aria-disabled:opacity-35';

  return (
    <div className="flex items-center gap-x-3 gap-y-1 not-roomy:flex-wrap max-[22rem]:gap-x-1">
      {icon && (
        <span className="text-soft max-[24rem]:hidden">
          <Icon name={icon} size={20} />
        </span>
      )}
      <label htmlFor={id} className="min-w-0 flex-1 font-medium leading-snug max-[22rem]:text-sm">
        {label}
      </label>
      <div className="flex flex-none items-center">
        <button
          type="button"
          data-quick
          aria-label={text.less(label)}
          aria-disabled={value <= min}
          onClick={() => step(-1)}
          className={button}
        >
          <Icon name="minus" size={20} />
        </button>
        <span className="flex w-18 items-baseline justify-center">
          <input
            id={id}
            inputMode="numeric"
            autoComplete="off"
            value={typed ?? value}
            size={Math.max(1, String(typed ?? value).length)}
            onFocus={(event) => event.target.select()}
            onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, '');
              setTyped(digits);
              if (digits) change(Number(digits));
            }}
            onBlur={() => setTyped(null)}
            className="h-12 min-w-12 rounded-small bg-transparent text-center text-xl font-semibold tabular-nums"
          />
          {unit && (
            <span aria-hidden="true" className="-ml-2 text-tab text-soft">
              {unit}
            </span>
          )}
        </span>
        <button
          type="button"
          data-quick
          aria-label={text.more(label)}
          aria-disabled={value >= max}
          onClick={() => step(1)}
          className={button}
        >
          <Icon name="plus" size={20} />
        </button>
      </div>
    </div>
  );
}
