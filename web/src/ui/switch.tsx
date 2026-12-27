import type { ReactNode } from 'react';

type SwitchProps = {
  label: string;
  more?: ReactNode;
  on: boolean;
  onChange: (on: boolean) => void;
};

/** On or off, at once. */
export function Switch({ label, more, on, onChange }: SwitchProps) {
  return (
    <label className="relative flex min-h-14 cursor-pointer items-center gap-4 rounded-field has-focus-visible:outline-3 has-focus-visible:outline-green">
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{label}</span>
        {more && <span className="block text-sm leading-snug text-soft">{more}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={on}
        aria-checked={on}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative h-8 w-13.5 flex-none rounded-full bg-strong peer-checked:bg-green after:absolute after:top-1 after:left-1 after:size-6 after:rounded-full after:bg-white peer-checked:after:bg-ground after:transition-transform after:duration-200 after:ease-out peer-checked:after:translate-x-5.5"
      />
    </label>
  );
}
