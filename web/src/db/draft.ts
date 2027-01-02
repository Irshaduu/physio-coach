import { db, getSetting, putSetting, write } from './schema';
import type { DraftPhoto, WorkoutDraft } from './types';

/**
 * What somebody has typed into a form, until it is saved. `of` is the workout's ID, or 'new'. It
 * survives everything: going back, a reload, and a phone that closes the browser for the camera.
 */
export async function readDraft(
  of: string,
): Promise<{ draft: WorkoutDraft; photo: DraftPhoto } | null> {
  const kept = await getSetting(`draft/${of}`);
  if (kept) return kept;
  const last = await getSetting('draft');
  return last?.of === of ? last : null;
}

export async function keepDraft(of: string, draft: WorkoutDraft, photo: DraftPhoto) {
  await putSetting(`draft/${of}`, { draft, photo });
}

export async function forgetDraft(of: string): Promise<void> {
  await write(async () => {
    await db.settings.delete(`draft/${of}`);
    if ((await getSetting('draft'))?.of === of) await db.settings.delete('draft');
  });
}
