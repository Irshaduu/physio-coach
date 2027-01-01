import { Icon } from './icon';

type TickProps = { label: string; on: boolean; onChange: (on: boolean) => void };

/** A box to tick, with its words. */
export function Tick({ label, on, onChange }: TickProps) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        checked={on}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="grid size-6 flex-none place-items-center rounded-tick border-[1.5px] border-strong text-transparent peer-checked:border-go peer-checked:bg-go peer-checked:text-on-go peer-focus-visible:outline-3 peer-focus-visible:outline-green peer-focus-visible:outline-offset-2"
      >
        <Icon name="done" size={16} />
      </span>
      {label}
    </label>
  );
}
