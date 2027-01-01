import type { ListEntry } from '../db';
import { Picture } from '../ui/stage';

/** Ready-made ones open with their steps, own ones as a form. */
export const addressOf = ({ id, mine }: ListEntry['workout']) =>
  mine ? `/workouts/${id}` : `/exercises/${id}`;

export function PlanPicture({ entry, className }: { entry: ListEntry; className?: string }) {
  const { workout, photo } = entry;
  return (
    <Picture
      name={workout.name}
      photo={photo}
      drawn={!workout.mine}
      part={workout.body_part}
      className={className}
    />
  );
}

/** The exercise that somebody has just made or changed. Home shows it, or it could be out of sight. */
export const newest: { id: string | null } = { id: null };
