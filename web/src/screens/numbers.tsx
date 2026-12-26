import { useEffect, useRef, useState } from 'react';
import { LIMITS, type WorkoutDraft } from '../db';
import { useText } from '../text';
import { NumberStepper } from '../ui/number-stepper';

type NumbersProps = {
  draft: WorkoutDraft;
  change: (some: Partial<WorkoutDraft>) => void;
  startOpen: boolean;
};

/** One line that is right for most people. Change opens the three numbers. */
export function Numbers({ draft, change, startOpen }: NumbersProps) {
  const text = useText();
  const [open, setOpen] = useState(startOpen);
  const numbers = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open && !startOpen) numbers.current?.scrollIntoView?.({ block: 'nearest' });
  }, [open, startOpen]);
  if (!open) {
    return (
      <div className="flex items-center justify-between gap-x-3 rounded-card not-roomy:flex-wrap bg-card py-1 pr-2 pl-4">
        <p>
          {text.numbers(draft.reps, draft.hold_seconds)}, {text.numbers_rest(draft.rest_seconds)}
        </p>
        <button
          type="button"
          aria-label={text.change_numbers}
          onClick={() => setOpen(true)}
          className="min-h-12 flex-none px-2 font-semibold text-green underline underline-offset-4"
        >
          {text.change}
        </button>
      </div>
    );
  }
  return (
    <div
      ref={numbers}
      className="grid scroll-mb-26 grid-cols-[repeat(auto-fit,minmax(6.25rem,1fr))] gap-2"
    >
      {(['reps', 'hold_seconds', 'rest_seconds'] as const).map((key) => (
        <NumberStepper
          key={key}
          label={text[key]}
          value={draft[key]}
          min={LIMITS[key].min}
          max={LIMITS[key].max}
          onChange={(value) => change({ [key]: value })}
        />
      ))}
    </div>
  );
}
