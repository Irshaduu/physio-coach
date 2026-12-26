import { db } from './schema';

const shown = new Map<string, { stamp: string; url: string }>();

/**
 * Addresses for <img>, one for each picture on this phone. Only pictures that were not shown yet
 * are read, so moving a workout in a long list stays fast.
 */
export async function photoAddresses(): Promise<Map<string, string>> {
  const keys = (await db.photos.orderBy('[workout_id+stamp]').keys()) as unknown as [
    string,
    string,
  ][];
  const addresses = new Map<string, string>();
  for (const [id, stamp] of keys) {
    let picture = shown.get(id);
    if (picture?.stamp !== stamp) {
      const stored = await db.photos.get(id);
      if (!stored) continue;
      if (picture) URL.revokeObjectURL(picture.url);
      picture = {
        stamp,
        url: URL.createObjectURL(new Blob([stored.bytes], { type: stored.type })),
      };
      shown.set(id, picture);
    }
    addresses.set(id, picture.url);
  }
  return addresses;
}
