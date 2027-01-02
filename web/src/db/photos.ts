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
  const missing = keys.filter(([id, stamp]) => shown.get(id)?.stamp !== stamp).map(([id]) => id);
  // All in one question: a hundred single ones made opening a long list slow. Only when one of them is
  // damaged, each for itself: that one is missing then, and not the whole plan.
  const each = () => Promise.all(missing.map((id) => db.photos.get(id).catch(() => undefined)));
  for (const stored of missing.length ? await db.photos.bulkGet(missing).catch(each) : []) {
    if (!stored) continue;
    const { workout_id, stamp, type, bytes } = stored;
    const before = shown.get(workout_id);
    // Another part of the screen asked at the same moment and shows it already.
    if (before?.stamp === stamp) continue;
    if (before) URL.revokeObjectURL(before.url);
    shown.set(workout_id, { stamp, url: URL.createObjectURL(new Blob([bytes], { type })) });
  }
  return new Map(
    keys.flatMap(([id]) => {
      const url = shown.get(id)?.url;
      return url ? [[id, url] as const] : [];
    }),
  );
}
