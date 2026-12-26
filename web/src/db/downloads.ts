/** Fetches my pictures and Malayalam clips that are not on this phone yet. Nothing waits for it. */
import { newId } from '../id';
import { askBytes } from './request';
import { type ClipPart, db, getSetting, write } from './schema';

const MISSES = 3; // in a row: then it is the internet or the server, not one name

export async function getMissing(): Promise<void> {
  if (!(await getSetting('bootstrap_at')) || (await getSetting('signed_out'))) return;
  await getPhotos();
  await getClips();
}

async function getPhotos(): Promise<void> {
  const have = new Map(
    (await db.photos.toArray()).map((photo) => [photo.workout_id, photo.photo_url]),
  );
  let misses = 0;
  for (const { id, mine, photo_url } of await db.workouts.toArray()) {
    // A picture without an address was made here and is still on its way to the server.
    if (!mine || !photo_url || have.get(id) === photo_url || have.get(id) === null) continue;
    const picture = await askBytes(photo_url, 'image/');
    if (!picture && ++misses === MISSES) return; // the next conversation tries again
    if (!picture) continue;
    misses = 0;
    await write(async () => {
      if ((await db.workouts.get(id))?.photo_url !== photo_url) return;
      if ((await db.photos.get(id))?.photo_url === null) return;
      await db.photos.put({ workout_id: id, stamp: newId(), ...picture, photo_url });
    });
  }
}

async function getClips(): Promise<void> {
  const me = await getSetting('me');
  if (me?.language !== 'ml') return;
  const waiting = new Set((await db.outbox.toArray()).map((row) => row.address));
  const wanted: { of: string; part: ClipPart; text: string; address: string }[] = [];
  if (me.name && !waiting.has('me')) {
    wanted.push({ of: 'me', part: 'person', text: me.name, address: '/api/me/voice' });
  }
  for (const { id, mine, name, description } of await db.workouts.toArray()) {
    if (!mine || waiting.has(`workout/${id}`)) continue;
    const address = `/api/workouts/${id}/voice`;
    wanted.push({ of: id, part: 'name', text: name, address: `${address}/name` });
    if (!description) continue;
    wanted.push({
      of: id,
      part: 'description',
      text: description,
      address: `${address}/description`,
    });
  }
  let misses = 0;
  for (const { of, part, text, address } of wanted) {
    if ((await db.clips.get([of, part]))?.text === text) continue;
    const clip = await askBytes(address, 'audio/');
    if (!clip && ++misses === MISSES) return; // the phone's own voice stands in until then
    if (!clip) continue;
    misses = 0;
    await db.clips.put({ of, part, text, bytes: clip.bytes });
  }
}
