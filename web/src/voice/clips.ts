/** The Malayalam sound files that come with the app. scripts/make-voice.py makes them. */
import { READY } from '../db';
import { lines, numbers } from './lines';

/** What every session needs. */
const GENERAL = [...Object.values(lines).map((line) => line.ml), ...numbers.map(String)];
const textsOf = (workouts: typeof READY) =>
  workouts.flatMap((workout) => [workout.name_ml, workout.description_ml]);

/** Everything that has a file. */
export const FIXED = new Set([...GENERAL, ...textsOf(READY)].filter(Boolean));

const FOLDER = `${import.meta.env.BASE_URL}voice/ml/`;
const KEPT = 'physiocoach-voice-1';
const TOO_LONG = 20_000;

const loaded = new Map<string, Promise<ArrayBuffer>>();
let wanted: string[] = [];
let loading = false;

/**
 * The file is named after what it says, so a changed text can never play its old sound. The same
 * sum is in scripts/make-voice.py.
 */
export function clipFile(text: string): string {
  let value = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    value = Math.imul(value ^ byte, 0x01000193) >>> 0;
  }
  return `${value.toString(16).padStart(8, '0')}.mp3`;
}

/** The sound of a text in FIXED: from the phone, or from the internet the first time. */
export function fixedClip(text: string): Promise<ArrayBuffer> {
  const file = clipFile(text);
  const known = loaded.get(file);
  if (known) return known;
  const clip = load(file);
  loaded.set(file, clip);
  clip.catch(() => loaded.delete(file));
  return clip;
}

/**
 * Gets the files that a session with these workouts needs and that are not on the phone yet, one by
 * one. All hundred workouts together would be megabytes that nobody hears. Stops without internet.
 */
export async function loadFixedClips(workouts: string[]): Promise<void> {
  wanted = [...GENERAL, ...textsOf(READY.filter(({ id }) => workouts.includes(id)))];
  if (loading) return; // it goes on with what is wanted now
  loading = true;
  try {
    const cache = await openKept();
    const kept = new Set<string>();
    const files = new Set([...FIXED].map(clipFile));
    for (const request of (await cache?.keys()) ?? []) {
      const file = request.url.split('/').at(-1) ?? '';
      if (files.has(file)) kept.add(file);
      else await cache?.delete(request);
    }
    const next = () => wanted.find((text) => text && !kept.has(clipFile(text)));
    for (let text = next(); text; text = next()) {
      await fixedClip(text);
      kept.add(clipFile(text));
    }
  } catch {
    // No internet, or no room. The next call goes on from here.
  } finally {
    loading = false;
  }
}

async function load(file: string): Promise<ArrayBuffer> {
  const address = FOLDER + file;
  const cache = await openKept();
  if (cache) loaded.delete(file); // it need not stay in memory as well
  const kept = await cache
    ?.match(address)
    .then((answer) => answer?.arrayBuffer())
    .catch(() => undefined);
  if (kept) return kept;
  const answer = await fetch(address, { signal: AbortSignal.timeout(TOO_LONG) });
  if (!answer.ok || !answer.headers.get('Content-Type')?.startsWith('audio/')) {
    throw new Error(`No sound at ${address}`);
  }
  const bytes = await answer.arrayBuffer();
  cache?.put(address, new Response(bytes)).catch(() => {});
  return bytes;
}

/** Without https there is no such place on the phone. The files then stay in memory. */
async function openKept(): Promise<Cache | null> {
  try {
    return await caches.open(KEPT);
  } catch {
    return null;
  }
}
