import type { Numbers as Amount } from '../api/types';
import { LIMITS } from '../db';
import { useText } from '../text';
import { NumberStepper } from '../ui/number-stepper';
import { Switch } from '../ui/switch';

type NumbersProps = {
  amount: Amount;
  change: (some: Partial<Amount>) => void;
  /** It can be done with one side and then with the other. */
  sided: boolean;
  /** It goes on moving instead of being held. */
  moves?: boolean;
};

/** How often, how long, and on which sides. */
export function Numbers({ amount, change, sided, moves }: NumbersProps) {
  const text = useText();
  const rows = [
    ['reps', 'repeat', text.reps],
    ['hold_seconds', 'hold', moves ? text.move_seconds : text.hold_seconds],
    ['rest_seconds', 'rest', text.rest_seconds],
  ] as const;
  return (
    <div className="surface grid grid-cols-1 gap-1.5 px-4 py-3 max-[22rem]:px-3">
      {rows.map(([key, icon, label]) => (
        <NumberStepper
          key={key}
          icon={icon}
          label={label}
          unit={key === 'reps' ? undefined : text.seconds_short}
          value={amount[key]}
          min={LIMITS[key].min}
          max={LIMITS[key].max}
          onChange={(value) => change({ [key]: value })}
        />
      ))}
      {sided && (
        <Switch
          label={text.both_sides}
          more={text.both_sides_more}
          on={amount.both_sides}
          onChange={(both_sides) => change({ both_sides })}
        />
      )}
    </div>
  );
}
