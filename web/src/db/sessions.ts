import type { SessionIn } from '../api/types';
import type { Run } from '../engine/types';
import { queue } from './outbox';
import { type ClipPart, db, getSetting, putSetting, write } from './schema';

/** Keeps a session that has ended. Call it once; a second time with the same ID changes nothing. */
export async function saveSession(id: string, session: SessionIn): Promise<void> {
  await write(async () => {
    if (await db.sessions.get(id)) return;
    const { items } = session;
    await db.sessions.add({
      ...session,
      id,
      done: items.reduce((sum, item) => sum + item.done_reps, 0),
      target: items.reduce((sum, item) => sum + item.target_reps, 0),
    });
    await queue({ kind: 'session', id, body: session });
  });
}

/** The session that is running or was left open, or null. */
export async function loadRun(): Promise<Run | null> {
  return (await getSetting('run')) ?? null;
}

export async function saveRun(run: Run | null): Promise<void> {
  if (run) await putSetting('run', run);
  else await db.settings.delete('run');
}

/** The Malayalam clip of a workout (by its ID) or of my name ('me'). Null if there is none yet. */
export async function readClip(of: string, part: ClipPart): Promise<ArrayBuffer | null> {
  const clip = await db.clips.get([of, part]);
  if (!clip) return null;
  return clip.text === (await textOf(of, part)) ? clip.bytes : null; // or it says something old
}

/** What this clip has to say at the moment. */
export async function textOf(of: string, part: ClipPart): Promise<string | undefined> {
  return part === 'person' ? (await getSetting('me'))?.name : (await db.workouts.get(of))?.[part];
}
