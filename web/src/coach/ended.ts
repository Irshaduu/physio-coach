import type { SessionIn } from '../api/types';
import { type Run, repsOf } from '../engine';

/** What stays of a run that is over, or null when not one rep was finished. */
export function endedSession(
  run: Run,
  status: SessionIn['status'],
  daily_goal: SessionIn['daily_goal'],
): SessionIn | null {
  if (!run.done.some((reps) => reps > 0)) return null;
  return {
    started_at: run.started_at,
    utc_offset_minutes: run.utc_offset_minutes,
    ended_at: run.last_active_at,
    status,
    daily_goal,
    items: run.items.map((item, index) => ({
      workout_id: item.workout_id,
      name: item.name,
      target_reps: repsOf(item),
      hold_seconds: item.hold_seconds,
      done_reps: run.done[index] ?? 0,
    })),
  };
}
