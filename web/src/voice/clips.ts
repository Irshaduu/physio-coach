/** The recorded sounds that come with the app. scripts/make-voice.py makes them. */
import { READY } from '../db';
import type { Item } from '../engine';
import { descriptionOf, type Language, nameOf, wordsOf } from '../text/texts';
import { COUNTED, counts, countText, exerciseText, PHRASES, phraseText, sentences } from './lines';
import { within } from './playing';

const FOLDER = `${import.meta.env.BASE_URL}voice/`;
const KEPT = 'physiocoach-voice-2';
const OLD = 'physiocoach-voice-1';
const TO_READ = 1000; // from the phone
const TO_LOAD = 20_000; // from the internet
const AT_ONCE = 6;
const TYPE = 'audio/mpeg';

/** For somebody who has no plan yet. */
const USUAL = { exercises: 5, times: 10, seconds: 20 };

/** What was read once stays in memory: a session needs the same few sounds again and again. */
const known = new Map<string, Promise<Blob | null>>();
/** The files that still have to be fetched. */
let wanted: string[] = [];
const tidied = new Map<Language, Promise<void>>();

/**
 * The file is named after its voice and what it says, so a changed text can never play its old
 * sound. The same sum is in scripts/make-voice.py.
 */
export function clipFile(text: string, language: Language): string {
  let value = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(`${wordsOf(language).coach.voice}: ${text}`)) {
    value = Math.imul(value ^ byte, 0x01000193) >>> 0;
  }
  return `${language}/${value.toString(16).padStart(8, '0')}.mp3`;
}

/** Everything that has a file. */
export const spoken = (language: Language): string[] => [
  ...counts(wordsOf(language).coach),
  ...sentences(wordsOf(language).coach),
  ...READY.flatMap((each) => [nameOf(each, language), descriptionOf(each, language)]),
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

/** Kind words for the middle and the end of a session. */
const CAN_WAIT = /^(half|over|end|early) /;

/** What the coach says in a session with these exercises, the first things first. */
export function neededFor(language: Language, items: Item[]): string[] {
  const exercises = items.length || USUAL.exercises;
  const most = (what: 'reps' | 'hold_seconds', usual: number) =>
    items.length ? Math.max(...items.map((item) => item[what])) : usual;
  const seconds = most('hold_seconds', USUAL.seconds);
  const hasOwn = items.some(({ own }) => own);
  const { coach } = wordsOf(language);
  const upTo = (last: number, text: (n: number) => string) =>
    Array.from({ length: last }, (_, index) => text(index + 1));
  const mine = new Set(items.map(({ workout_id }) => workout_id));
  const phrases = (canWait: boolean) =>
    PHRASES.filter((each) => CAN_WAIT.test(each) === canWait && (each !== 'own' || hasOwn)).map(
      (each) => phraseText(each, coach),
    );
  return [
    ...phrases(false),
    ...COUNTED.filter((n) => n <= seconds).map((n) => countText(n, coach)),
    ...upTo(exercises, (n) => exerciseText(n, coach)),
    ...upTo(most('reps', USUAL.times), coach.time),
    ...READY.filter(({ id }) => mine.has(id)).flatMap((each) => [
      nameOf(each, language),
      descriptionOf(each, language),
    ]),
    ...phrases(true),
  ];
}

/**
 * Gets all of that onto the phone. Call it whenever the language or the plan changes: what was wanted
 * before is not fetched any more. False: an answer was lost, or there is no internet. The next call
 * goes on from there.
 */
export async function loadSounds(language: Language, items: Item[]): Promise<boolean> {
  wanted.length = 0;
  const mine = neededFor(language, items).map((text) => clipFile(text, language));
  wanted = mine;
  const tidy = tidied.get(language) ?? within(TO_READ, tidyUp(language), undefined);
  tidied.set(language, tidy);
  await tidy;
  const all = await Promise.all(Array.from({ length: AT_ONCE }, () => loadNext(mine)));
  return all.every(Boolean);
}

async function loadNext(files: string[]): Promise<boolean> {
  try {
    for (let file = files.shift(); file; file = files.shift()) await fileOf(file);
    return true;
  } catch {
    files.length = 0; // the others would only wait for the same
    return false;
  }
}

/**
 * Throws away what an older version of the app has left on the phone. Those of another language wait until
 * it is chosen again: the app does not know its words now.
 */
async function tidyUp(language: Language): Promise<void> {
  try {
    await caches.delete(OLD);
    const cache = await caches.open(KEPT);
    const files = new Set(spoken(language).map((text) => clipFile(text, language)));
    for (const { url } of await cache.keys()) {
      const file = url.split('/').slice(-2).join('/');
      if (file.startsWith(`${language}/`) && !files.has(file)) await cache.delete(url);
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
