import type { RunView } from '../coach';
import { repsOf } from '../engine';
import { exerciseOf } from '../library';
import { useLanguage } from '../text';
import { Icon, type IconName } from '../ui/icon';

type Items = RunView['items'];

/** One piece for each exercise of the session; each fills up on its own. */
export function SessionBar({ items, done, at }: { items: Items; done: number[]; at: number }) {
  return (
    <div aria-hidden="true" className="col-span-full flex gap-1">
      {items.map((item, index) => (
        <span
          key={item.workout_id}
          className={`h-1.5 min-w-0 flex-1 overflow-hidden rounded-full ${index === at ? 'bg-strong' : 'bg-track'}`}
        >
          <span
            className="block h-full origin-left rounded-full bg-go transition-transform duration-500"
            style={{ transform: `scaleX(${(done[index] ?? 0) / repsOf(item)})` }}
          />
        </span>
      ))}
    </div>
  );
}

/** What to watch out for with a ready-made exercise. The coach does not read this aloud. */
export function Careful({ id }: { id: string }) {
  const exercise = exerciseOf(id);
  const ml = useLanguage() === 'ml';
  if (!exercise) return null;
  return (
    <p className="flex gap-2 text-ink">
      <span className="pt-0.5 text-amber">
        <Icon name="care" size={20} />
      </span>
      {(ml && exercise.careful_ml) || exercise.careful}
    </p>
  );
}

type ControlProps = {
  icon: IconName;
  name: string;
  onClick: () => void;
  large?: boolean;
  disabled?: boolean;
  className?: string;
};

/** Round, as on a music player, with its name below it. All names stand on one line. */
export function Control({ icon, name, onClick, large, disabled, className = '' }: ControlProps) {
  return (
    <button
      type="button"
      onClick={({ detail, currentTarget }) => {
        if (detail) currentTarget.blur(); // after a click the space bar pauses, and not this button
        onClick();
      }}
      disabled={disabled}
      className={`group grid w-24 justify-items-center gap-1.5 rounded-field text-tab leading-tight font-medium short:gap-1 low:gap-0.5 ${disabled ? 'invisible' : ''}`}
    >
      <span
        className={`grid place-items-center rounded-full transition-transform duration-200 ease-out group-active:scale-90 ${large ? 'size-(--key) bg-linear-to-b from-go-top to-go text-on-go shadow-go' : `my-[calc((var(--key)-var(--key-beside))/2)] size-(--key-beside) outline -outline-offset-1 ${className}`}`}
      >
        <Icon name={icon} size={large ? 36 : 26} />
      </span>
      {name}
    </button>
  );
}
