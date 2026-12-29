/** Fetches my pictures that are not on this phone yet. Nothing waits for it. */
import { newId } from '../id';
import { askPicture } from './request';
import { db, getSetting, write } from './schema';

export async function getMissing(): Promise<void> {
  if (!(await getSetting('bootstrap_at')) || (await getSetting('signed_out'))) return;
  const have = new Map(
    (await db.photos.toArray()).map((photo) => [photo.workout_id, photo.photo_url]),
  );
  for (const { id, mine, photo_url } of await db.workouts.toArray()) {
    // A picture without an address was made here and is still on its way to the server.
    if (!mine || !photo_url || have.get(id) === photo_url || have.get(id) === null) continue;
    const picture = await askPicture(photo_url);
    if (picture === 'no_answer') return; // the next conversation tries again
    if (picture === 'none') continue;
    await write(async () => {
      if ((await db.workouts.get(id))?.photo_url !== photo_url) return;
      if ((await db.photos.get(id))?.photo_url === null) return;
      await db.photos.put({ workout_id: id, stamp: newId(), ...picture, photo_url });
    });
  }
}
