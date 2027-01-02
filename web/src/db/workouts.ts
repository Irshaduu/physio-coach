import type { Numbers, Workout } from '../api/types';
import { newId } from '../id';
import { READY } from './library';
import { LIMITS, tidy } from './limits';
import { forgetPhotoChanges, queue } from './outbox';
import { db, write } from './schema';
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

  await write(async () => {
    const old = await db.workouts.get(id);
    if (!old || old.mine) {
      await db.workouts.put({ ...(old ?? emptyWorkout(id)), name, description, body_part });
      await queue({ kind: 'workout', id, body: { name, description, body_part } });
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
    await db.list.put({
      workout_id: id,
      position: (await db.list.get(id))?.position ?? (await nextPosition()),
      reps: within(draft.reps, LIMITS.reps),
      hold_seconds: within(draft.hold_seconds, LIMITS.hold_seconds),
      rest_seconds: within(draft.rest_seconds, LIMITS.rest_seconds),
      both_sides,
    });
    await queueList({ changed: [id] });
  });
  void navigator.storage?.persist?.(); // asks the browser to keep the data
}

/** Puts ready-made workouts at the end of my list, with these numbers or those they suggest. */
export async function addReady(ids: string[], numbers?: Map<string, Numbers>): Promise<void> {
  await write(async () => {
    const changed: string[] = [];
    for (const id of ids) {
      const ready = READY.find((workout) => workout.id === id);
      if (!ready?.suggested) continue;
      await db.workouts.put(ready);
      const row = await db.list.get(id); // also there when it was taken off a moment ago
      const mine = numbers?.get(id);
      if (row && !mine) continue;
      const position = row?.position ?? (await nextPosition());
      await db.list.put({ workout_id: id, position, ...(mine ?? ready.suggested) });
      changed.push(id);
    }
    await queueList({ changed });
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
    await queueList();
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
async function queueList(done: { changed?: string[]; gone?: string[] } = {}): Promise<void> {
  const body = (await db.list.orderBy('position').toArray()).map(({ position: _, ...row }) => row);
  await queue({ kind: 'list', body, changed: [], gone: [], ...done });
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
