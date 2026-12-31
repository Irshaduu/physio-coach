import type { ReactNode } from 'react';
import { type Item, repsOf } from '../engine';
import { exerciseOf } from '../library';
import { useLanguage, useText } from '../text';
import { Icon, type IconName } from '../ui/icon';
import { Words } from '../ui/words';

type HowFarProps = {
  items: Item[];
  done: number[];
  at: number;
  seconds_left: number;
  className: string;
};

/** How far the session is: a bar and "Exercise 2 of 7, 18 min left". */
export function HowFar({ items, done, at, seconds_left, className }: HowFarProps) {
  const text = useText();
  return (
    <div className={className}>
      <SessionBar items={items} done={done} at={at} />
      <p className="text-center text-sm leading-snug sideways:text-left desk:text-left desk:text-base">
        <span className="font-medium">{text.workout_of(at + 1, items.length)}</span>
        <span className="text-soft">, {text.minutes_left(toMinutes(seconds_left))}</span>
      </p>
    </div>
  );
}

export const toMinutes = (seconds: number) => Math.max(1, Math.ceil(seconds / 60));

type SessionBarProps = { items: Item[]; done: number[]; at: number };

/** One piece for each exercise of the session; each fills up on its own. */
export function SessionBar({ items, done, at }: SessionBarProps) {
  return (
    <div aria-hidden="true" className="flex gap-1">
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

/** The round buttons. On Home and in the session they have the same place. */
export function Keys({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start justify-center gap-7 text-ink [grid-area:keys] short:gap-4 sideways:gap-3">
      {children}
    </div>
  );
}

const LOOKS = {
  stop: 'bg-coral/15 text-coral outline-coral/30',
  skip: 'bg-raised outline-line',
};

type ControlProps = {
  icon: IconName;
  name: string;
  onClick: () => void;
  large?: boolean;
  disabled?: boolean;
};

/** Round, as on a music player, with its name below it. All names stand on one line. */
export function Control({ icon, name, onClick, large, disabled }: ControlProps) {
  const look = LOOKS[icon as keyof typeof LOOKS];
  return (
    <button
      type="button"
      onClick={({ detail, currentTarget }) => {
        if (detail) currentTarget.blur(); // after a click the space bar pauses, and not this button
        onClick();
      }}
      disabled={disabled}
      className={`group grid w-24 min-w-0 justify-items-center gap-1.5 rounded-field text-tab leading-tight font-medium short:gap-1 low:gap-0.5 ${disabled ? 'invisible' : ''}`}
    >
      <span
        className={`grid place-items-center rounded-full transition-transform duration-200 ease-out group-active:scale-90 ${large ? 'size-(--key) bg-linear-to-b from-go-top to-go text-on-go shadow-go' : `my-[calc((var(--key)-var(--key-beside))/2)] size-(--key-beside) outline -outline-offset-1 ${look}`}`}
      >
        <Icon name={icon} size={large ? 36 : 26} />
      </span>
      {/* Always as high, whatever the letters: the buttons stand at the bottom of the screen. */}
      <span className="h-[1.25em] whitespace-nowrap">
        <Words>{name}</Words>
      </span>
    </button>
  );
}
