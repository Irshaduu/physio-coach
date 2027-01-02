import type { Numbers, Workout } from '../api/types';
import { newId } from '../id';
import { READY } from './library';
import { LIMITS, tidy } from './limits';
import { forgetPhotoChanges, inWords, queue } from './outbox';
import { type Done, db, write } from './schema';
import type { WorkoutDraft } from './types';

const UNDO_MS = 6000;
let lastDelete: ReturnType<typeof setTimeout> | undefined;

/**
 * Makes or changes a workout. Photo missing: keep the one it has. Photo null: remove it.
 * Of a ready-made workout only the numbers change.
 */
export async function saveWorkout(draft: WorkoutDraft, photo?: Blob | null): Promise<void> {
  const name = tidy(draft.name, LIMITS.name);
  const description = tidy(draft.description, LIMITS.description);
  if (!name) throw new Error('A workout needs a name');
  const { id, body_part = null, both_sides = false } = draft;
  const bytes = photo ? await photo.arrayBuffer() : null; // before the transaction, or it would end

  const words = { name, description, body_part };
  const numbers = {
    workout_id: id,
    reps: within(draft.reps, LIMITS.reps),
    hold_seconds: within(draft.hold_seconds, LIMITS.hold_seconds),
    rest_seconds: within(draft.rest_seconds, LIMITS.rest_seconds),
    both_sides,
  };

  await write(async () => {
    const old = await db.workouts.get(id);
    const row = await db.list.get(id);
    // The server hears only of what is new: the rest may be different on another phone by now. But what
    // it has refused is not there, so then all of it goes again.
    const problems = db.problems.filter(({ change }) => 'id' in change && change.id === id);
    const isRefused = !!(await problems.count());
    if (!old || old.mine) {
      const isSame =
        old?.name === name && old.description === description && old.body_part === body_part;
      if (!isSame || isRefused) {
        await db.workouts.put({ ...(old ?? emptyWorkout(id)), ...words });
        await queue({ kind: 'workout', id, body: words });
      }
      if (photo && bytes) {
        await db.photos.put({
          workout_id: id,
          stamp: newId(),
          type: photo.type,
          bytes,
          photo_url: null,
        });
        await queue({ kind: 'photo', id });
      } else if (photo === null && (await db.photos.get(id))) {
        await db.photos.delete(id);
        await db.workouts.update(id, { photo_url: null });
        await queue({ kind: 'photo_gone', id });
      }
    }
    if (row && !isRefused && inWords([row]) === inWords([numbers])) return;
    const position = row?.position ?? (await nextPosition());
    await db.list.put({ ...numbers, position });
    await queueList(row ? { changed: [id] } : { added: [id] });
  });
  void navigator.storage?.persist?.(); // asks the browser to keep the data
}

/** Puts ready-made workouts at the end of my list, with these numbers or those they suggest. */
export async function addReady(ids: string[], numbers?: Map<string, Numbers>): Promise<void> {
  await write(async () => {
    const [added, changed]: [string[], string[]] = [[], []];
    for (const id of ids) {
      const ready = READY.find((workout) => workout.id === id);
      if (!ready?.suggested) continue;
      await db.workouts.put(ready);
      const row = await db.list.get(id); // also there when it was taken off a moment ago
      const now = { ...(numbers?.get(id) ?? row ?? ready.suggested), workout_id: id };
      if (row && inWords([row]) === inWords([now])) continue;
      const position = row?.position ?? (await nextPosition());
      await db.list.put({ ...now, position });
      (row ? changed : added).push(id);
    }
    await queueList({ added, changed });
  });
}

/** Moves a workout one place up (-1) or down (1). */
export async function moveWorkout(id: string, by: 1 | -1): Promise<void> {
  await write(async () => {
    const rows = await db.list.orderBy('position').toArray();
    const gone = new Set(await db.workouts.filter((workout) => !!workout.deleted_at).primaryKeys());
    const from = rows.findIndex((row) => row.workout_id === id);
    let to = from + by;
    while (rows[to] && gone.has((rows[to] as (typeof rows)[number]).workout_id)) to += by;
    const [row, other] = [rows[from], rows[to]];
    if (!row || !other) return;
    rows[from] = other;
    rows[to] = row;
    await db.list.bulkPut(rows.map((each, position) => ({ ...each, position })));
    await queueList({ moved: true });
  });
}

/** Hides the workout. For six seconds undoDelete brings it back; then it is really deleted. */
export async function deleteWorkout(id: string): Promise<void> {
  await write(async () => {
    await finishDeletes(); // Undo is only ever about the last one
    await db.workouts.update(id, { deleted_at: new Date().toISOString() });
  });
  clearTimeout(lastDelete);
  lastDelete = setTimeout(() => void finishDeletes(id), UNDO_MS);
}

export async function undoDelete(id: string): Promise<void> {
  clearTimeout(lastDelete);
  await write(() => db.workouts.update(id, { deleted_at: undefined }));
}

/** Really deletes what is hidden: one workout, or all of them. Also runs when the app opens. */
export async function finishDeletes(only?: string): Promise<void> {
  await write(async () => {
    const hidden = await db.workouts.filter((workout) => !!workout.deleted_at).toArray();
    for (const { id, mine } of hidden) {
      if (only && id !== only) continue;
      await db.workouts.delete(id);
      await db.list.delete(id);
      if (mine) {
        await db.photos.delete(id);
        await forgetPhotoChanges(id);
        await queue({ kind: 'workout_gone', id });
      } else await queueList({ gone: [id] }); // a ready-made one only leaves my list
    }
  });
}

/** With what somebody has just done. Everything else in it may be different on another phone by now. */
async function queueList(done: Partial<Done>): Promise<void> {
  const body = (await db.list.orderBy('position').toArray()).map(({ position: _, ...row }) => row);
  const all = { added: [], changed: [], gone: [], moved: false, ...done };
  await queue({ kind: 'list', body, done: all });
}

async function nextPosition(): Promise<number> {
  return ((await db.list.orderBy('position').last())?.position ?? -1) + 1;
}

function emptyWorkout(id: string): Workout {
  return {
    id,
    mine: true,
    name: '',
    description: '',
    body_part: null,
    photo_url: null,
    suggested: null,
  };
}

function within(value: number, { min, max }: { min: number; max: number }): number {
  return Math.min(max, Math.max(min, Math.round(value) || min));
}
