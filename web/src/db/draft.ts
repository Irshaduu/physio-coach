import { db, getSetting, putSetting, write } from './schema';
import type { DraftPhoto, WorkoutDraft } from './types';

/**
 * The form that was typed in last, until it is saved. `of` is the workout's ID, or 'new'. It
 * survives everything: going back, a reload, and a phone that closes the browser for the camera.
 */
export async function readDraft(
  of: string,
): Promise<{ draft: WorkoutDraft; photo: DraftPhoto } | null> {
  const kept = await getSetting('draft');
  return kept?.of === of ? kept : null;
}

export async function keepDraft(of: string, draft: WorkoutDraft, photo: DraftPhoto) {
  await putSetting('draft', { of, draft, photo });
}

export async function forgetDraft(of: string): Promise<void> {
  await write(async () => {
    if (await readDraft(of)) await db.settings.delete('draft');
  });
}
