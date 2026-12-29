/** The recorded sounds that come with the app. scripts/make-voice.py makes them. */
import { READY } from '../db';
import type { Item } from '../engine';
import { type Language, nameOf, workoutDescription } from '../text/texts';
import {
  counts,
  exerciseText,
  lines,
  type Phrase,
  packs,
  sentences,
  timeText,
  VOICES,
} from './lines';
import { within } from './playing';

const FOLDER = `${import.meta.env.BASE_URL}voice/`;
const KEPT = 'physiocoach-voice-2';
const OLD = 'physiocoach-voice-1';
const TO_READ = 1000; // from the phone
const TO_LOAD = 20_000; // from the internet
const AT_ONCE = 6;
const TYPE = 'audio/mpeg';

/** For somebody who has no plan yet. */
const USUAL = { exercises: 5, times: 10 };

/** What was read once stays in memory: a session needs the same few sounds again and again. */
const known = new Map<string, Promise<Blob | null>>();
let wanted: string[] = [];
let loading: Promise<boolean> | null = null;
let tidied: Promise<void> | undefined;

/**
 * The file is named after its voice and what it says, so a changed text can never play its old
 * sound. The same sum is in scripts/make-voice.py.
 */
export function clipFile(text: string, language: Language): string {
  let value = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(`${VOICES[language]}: ${text}`)) {
    value = Math.imul(value ^ byte, 0x01000193) >>> 0;
  }
  return `${language}/${value.toString(16).padStart(8, '0')}.mp3`;
}

/** Everything that has a file. */
export const spoken = (language: Language): string[] => [
  ...counts(language),
  ...sentences(language),
  ...READY.flatMap((each) => [nameOf(each, language), workoutDescription(each, language)]),
];

/**
 * The sound of a text: from memory, from the phone, or from the internet the first time. Null when
 * the host does not have it.
 */
export function soundOf(text: string, language: Language): Promise<Blob | null> {
  return fileOf(clipFile(text, language));
}

function fileOf(file: string): Promise<Blob | null> {
  const old = known.get(file);
  if (old) return old;
  const sound = load(file);
  known.set(file, sound);
  const forget = () => void known.delete(file);
  sound.then((found) => found ?? forget(), forget);
  return sound;
}

/** What the coach says in a session with these exercises, the first things first. */
export function neededFor(language: Language, items: Item[]): string[] {
  const exercises = items.length || USUAL.exercises;
  const times = Math.max(...items.map(({ reps }) => reps), items.length ? 1 : USUAL.times);
  const upTo = (most: number, text: typeof timeText) =>
    Array.from({ length: most }, (_, index) => text(index + 1, language));
  const phrases: Phrase[] = [...Object.values(lines), ...Object.values(packs).flat()];
  const mine = new Set(items.map(({ workout_id }) => workout_id));
  return [
    ...phrases.map((phrase) => phrase[language]),
    ...counts(language),
    ...upTo(exercises, exerciseText),
    ...upTo(times, timeText),
    ...READY.filter(({ id }) => mine.has(id)).flatMap((each) => [
      nameOf(each, language),
      workoutDescription(each, language),
    ]),
  ];
}

/**
 * Gets all of that onto the phone. Call it whenever the language or the plan changes. False: an
 * answer was lost, or there is no internet. The next call goes on from there.
 */
export function loadSounds(language: Language, items: Item[]): Promise<boolean> {
  wanted = neededFor(language, items).map((text) => clipFile(text, language));
  // One that is going on goes on with what is wanted now.
  loading ??= loadAll().finally(() => {
    loading = null;
  });
  return loading;
}

async function loadAll(): Promise<boolean> {
  tidied ??= within(TO_READ, tidyUp(), undefined);
  await tidied;
  const all = await Promise.all(Array.from({ length: AT_ONCE }, loadNext));
  return all.every(Boolean);
}

async function loadNext(): Promise<boolean> {
  try {
    for (let file = wanted.shift(); file; file = wanted.shift()) await fileOf(file);
    return true;
  } catch {
    wanted = []; // the others would only wait for the same
    return false;
  }
}

/** Throws away what an older version of the app has left on the phone. */
async function tidyUp(): Promise<void> {
  try {
    await caches.delete(OLD);
    const cache = await caches.open(KEPT);
    const files = new Set(
      (['en', 'ml'] as const).flatMap((each) => spoken(each).map((text) => clipFile(text, each))),
    );
    for (const { url } of await cache.keys()) {
      if (!files.has(url.split('/').slice(-2).join('/'))) await cache.delete(url);
    }
  } catch {
    // Without https there is no such place on the phone.
  }
}

async function load(file: string): Promise<Blob | null> {
  const address = FOLDER + file;
  const cache = await within(TO_READ, openKept(), null);
  const kept = await within(TO_READ, Promise.resolve(cache?.match(address)).then(bytesOf), null);
  if (kept) return soundFrom(kept);
  const answer = await fetch(address, { signal: AbortSignal.timeout(TO_LOAD) });
  if (!answer.ok || !answer.headers.get('Content-Type')?.startsWith('audio/')) return null;
  const bytes = await answer.arrayBuffer();
  const headers = { 'Content-Type': TYPE };
  cache?.put(address, new Response(bytes, { headers })).catch(() => {});
  return soundFrom(bytes);
}

const bytesOf = (answer: Response | undefined) => answer?.arrayBuffer() ?? null;
const soundFrom = (bytes: ArrayBuffer) => new Blob([bytes], { type: TYPE });

/** Without https there is no such place on the phone. The files then stay in memory only. */
async function openKept(): Promise<Cache | null> {
  try {
    return await caches.open(KEPT);
  } catch {
    return null;
  }
}
