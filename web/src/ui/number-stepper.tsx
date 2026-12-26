import { useState } from 'react';
import { useText } from '../text';
import { Icon } from './icon';

type NumberStepperProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
};

/** Less and more by tapping, or any number by typing. It never gives back a number out of range. */
export function NumberStepper({ label, value, min, max, onChange }: NumberStepperProps) {
  const text = useText();
  const [typed, setTyped] = useState<string | null>(null); // only while typing
  const change = (next: number) => onChange(Math.min(max, Math.max(min, next)));
  const step = (by: 1 | -1) => {
    setTyped(null);
    change(value + by);
  };

  return (
    <div className="flex flex-col rounded-card bg-card px-0.5 pt-2.5 pb-1 text-center">
      <label className="flex flex-1 flex-col">
        <span className="flex-1 text-sm leading-tight text-soft">{label}</span>
        <input
          inputMode="numeric"
          autoComplete="off"
          value={typed ?? value}
          onFocus={(event) => event.target.select()}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, '');
            setTyped(digits);
            if (digits) change(Number(digits));
          }}
          onBlur={() => setTyped(null)}
          className="h-12 w-full rounded-field bg-transparent text-center text-2xl font-bold tabular-nums"
        />
      </label>
      <div className="grid grid-cols-2 text-green">
        <button
          type="button"
          aria-label={text.less(label)}
          aria-disabled={value <= min}
          onClick={() => step(-1)}
          className="grid h-12 place-items-center rounded-field aria-disabled:opacity-30"
        >
          <Icon name="minus" />
        </button>
        <button
          type="button"
          aria-label={text.more(label)}
          aria-disabled={value >= max}
          onClick={() => step(1)}
          className="grid h-12 place-items-center rounded-field aria-disabled:opacity-30"
        >
          <Icon name="plus" />
        </button>
      </div>
    </div>
  );
}
