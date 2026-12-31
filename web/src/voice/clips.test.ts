import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LIMITS, READY } from '../db';
import type { Item } from '../engine';
import { COACH } from '../text/names';
import { counts, lines, MOST_TIMES, type Phrase, packs, timeText } from './lines';

const LANGUAGES = ['en', 'ml'] as const;
const folder = (language: string) => `public/voice/${language}`;

const item = (workout_id: string, reps = 3): Item => ({
  ...{ workout_id, name: '', description: '', body_part: null },
  ...{ reps, hold_seconds: 5, rest_seconds: 0 },
});
const [quad, heel] = READY as [(typeof READY)[number], (typeof READY)[number]];

/** A phone with an empty place for files, and an internet that has every file. */
async function phone({ cache = true, internet = true } = {}) {
  vi.resetModules();
  const kept = new Map<string, Response>();
  const store = {
    match: async (address: string): Promise<Response | undefined> => kept.get(address)?.clone(),
    put: async (address: string, answer: Response): Promise<void> => void kept.set(address, answer),
    keys: async () => [...kept.keys()].map((address) => ({ url: `http://phone${address}` })),
    delete: async (url: string) => kept.delete(url.replace('http://phone', '')),
  };
  const places = { open: async () => store, delete: vi.fn(async () => true) };
  vi.stubGlobal('caches', cache ? places : undefined);
  const asked = vi.fn(async (address: string) => {
    if (!internet) throw new TypeError('no internet');
    return new Response(`sound of ${address}`, { headers: { 'Content-Type': 'audio/mpeg' } });
  });
  vi.stubGlobal('fetch', asked);
  const clips = await import('./clips');
  return { ...clips, kept, store, places, asked };
}

afterEach(() => vi.unstubAllGlobals());

/** The seconds in an MP3 of ours: each of its pieces is 24 ms long and has 120 bytes. */
const secondsOf = (path: string) => (readFileSync(path).length / 120) * 0.024;

describe.each(LANGUAGES)('the sounds: %s', (language) => {
  it('are there for every text, with none left over', async () => {
    const { spoken, clipFile } = await phone();
    const texts = spoken(language);
    expect(texts.filter((text) => !text)).toEqual([]);
    const files = new Set(texts.map((text) => clipFile(text, language)));
    expect(files.size).toBe(new Set(texts).size);
    const there = readdirSync(folder(language)).map((file) => `${language}/${file}`);
    expect(there.sort()).toEqual([...files].sort());
  });

  it('of the seconds fit into their second, with room for a slow phone', async () => {
    const { clipFile } = await phone();
    const long = counts(language)
      .map((text) => [text, secondsOf(`public/voice/${clipFile(text, language)}`)] as const)
      .filter(([, seconds]) => seconds > 0.9 || seconds < 0.3);
    expect(long).toEqual([]);
  });

  it('are small, all the more those that everybody loads', async () => {
    const { clipFile, neededFor } = await phone();
    const size = (file: string) => readFileSync(`public/voice/${file}`).length;
    const all = readdirSync(folder(language)).map((file) => size(`${language}/${file}`));
    expect(Math.min(...all)).toBeGreaterThan(1000);
    expect(Math.max(...all)).toBeLessThan(90 * 1024);
    const general = neededFor(language, []);
    const sum = general.reduce((sum, text) => sum + size(clipFile(text, language)), 0);
    expect(sum).toBeLessThan(900 * 1024);
  });
});

describe('keeping them on the phone', () => {
  const hold = async (clips: Awaited<ReturnType<typeof phone>>) =>
    (await clips.soundOf(lines.hold.en, 'en'))?.text();

  it('gets each file once, and then works without internet', async () => {
    const clips = await phone();
    await Promise.all([clips.loadSounds('en', []), clips.loadSounds('en', [])]);
    const files = clips.asked.mock.calls.map(([address]) => address);
    expect(new Set(files).size).toBe(files.length);
    expect([...clips.kept.keys()].sort()).toEqual(files.sort());
    clips.asked.mockRejectedValue(new TypeError('no internet'));
    await clips.loadSounds('en', []);
    expect(await hold(clips)).toContain(clips.clipFile(lines.hold.en, 'en'));
    expect(clips.asked).toHaveBeenCalledTimes(files.length);
  });

  it('has what the first session needs, before anybody has chosen an exercise', async () => {
    const { loadSounds, clipFile, kept } = await phone();
    await loadSounds('ml', []);
    const has = (text: string) => kept.has(`/voice/${clipFile(text, 'ml')}`);
    expect(['വ്യായാമം 5.', 'പത്താമത്തേത്.', 'ഇരുപത്', lines.safety.ml].map(has)).toEqual(
      Array(4).fill(true),
    );
    expect(has('പതിനൊന്നാമത്തേത്.')).toBe(false);
    expect(has(quad.name_ml)).toBe(false);
  });

  it('gets what this plan needs and no more, also when it changes meanwhile', async () => {
    const { loadSounds, clipFile, kept } = await phone();
    const has = (text: string) => kept.has(`/voice/${clipFile(text, 'en')}`);
    const loading = loadSounds('en', [item(quad.id)]);
    await loadSounds('en', [item(quad.id), item(heel.id, 12)]);
    await loading;
    for (const text of [quad.name, quad.description, heel.name, heel.description]) {
      expect(has(text), text).toBe(true);
    }
    expect([has('Number 12.'), has('Number 13.')]).toEqual([true, false]);
    expect([has('Exercise 2.'), has('Exercise 3.')]).toEqual([true, false]);
    expect(has(READY[2]?.name ?? '')).toBe(false);
  });

  it('forgets the files of old texts, and all of the old voice', async () => {
    const { loadSounds, kept, places } = await phone();
    kept.set('/voice/en/00000000.mp3', new Response('old'));
    await loadSounds('en', []);
    expect(kept.has('/voice/en/00000000.mp3')).toBe(false);
    expect(places.delete).toHaveBeenCalledWith('physiocoach-voice-1');
  });

  it('does without a place on the phone', async () => {
    const clips = await phone({ cache: false });
    await clips.loadSounds('en', []);
    const count = clips.asked.mock.calls.length;
    expect(await hold(clips)).toMatch(/^sound/);
    expect(clips.asked).toHaveBeenCalledTimes(count); // it stayed in memory
  });

  it('says whether all is there, and gets only what is missing the next time', async () => {
    const clips = await phone();
    const needed = new Set(clips.neededFor('en', [])).size;
    clips.asked.mockRejectedValueOnce(new TypeError('lost'));
    expect(await clips.loadSounds('en', [])).toBe(false);
    const first = clips.asked.mock.calls.length;
    expect(first).toBeLessThan(needed);
    expect(await Promise.all([clips.loadSounds('en', []), clips.loadSounds('en', [])])).toEqual([
      true,
      true,
    ]);
    expect(clips.kept.size).toBe(needed);
    expect(clips.asked).toHaveBeenCalledTimes(needed + 1); // each of them once, and the lost one again
  });

  it('does not wait for ever for the phone', async () => {
    const clips = await phone();
    const never = () => new Promise<never>(() => {});
    Object.assign(clips.places, { open: never, delete: never });
    expect(await hold(clips)).toMatch(/^sound/);
    expect(await clips.loadSounds('en', [])).toBe(true);
  }, 20_000);

  it('gives up quietly without internet and tries again the next time', async () => {
    const clips = await phone({ internet: false });
    await clips.loadSounds('en', []);
    expect(clips.asked.mock.calls.length).toBeLessThan(10);
    await expect(hold(clips)).rejects.toThrow();
    clips.asked.mockResolvedValue(new Response('x', { headers: { 'Content-Type': 'audio/mpeg' } }));
    expect(await hold(clips)).toBe('x');
  });

  it('gets all the others when the host no longer has one of them', async () => {
    const clips = await phone();
    const gone = clips.clipFile(lines.go.en, 'en');
    const has = clips.asked.getMockImplementation() as (address: string) => Promise<Response>;
    clips.asked.mockImplementation(async (address) =>
      address.endsWith(gone) ? new Response('', { status: 404 }) : has(address),
    );
    await clips.loadSounds('en', []);
    expect(clips.kept.size).toBe(new Set(clips.neededFor('en', [])).size - 1);
    expect(await clips.soundOf(lines.go.en, 'en')).toBeNull();
    clips.asked.mockImplementation(has);
    expect(await clips.soundOf(lines.go.en, 'en')).not.toBeNull(); // asked again
  });

  it.each([
    ['keeping it hangs', { put: () => new Promise<void>(() => {}) }],
    ['reading it hangs', { match: () => new Promise<Response>(() => {}) }],
    [
      'the kept file cannot be read',
      { match: async () => ({ arrayBuffer: () => Promise.reject(new Error()) }) as Response },
    ],
  ])('gives the sound also when %s', async (_, broken) => {
    const clips = await phone();
    Object.assign(clips.store, broken);
    expect(await hold(clips)).toMatch(/^sound/);
  });

  it('does not take a web page for a sound', async () => {
    const clips = await phone();
    clips.asked.mockResolvedValue(
      new Response('<html>', { headers: { 'Content-Type': 'text/html' } }),
    );
    expect(await clips.soundOf(lines.hold.en, 'en')).toBeNull();
    expect(clips.kept.size).toBe(0);
  });
});

describe('the lines', () => {
  const kind: Phrase[] = Object.values(packs).flat();

  it('never tell anybody to go on in spite of pain or tiredness', () => {
    const wrong =
      /pain|hurt|burn|discomfort|push|quit|give up|keep going|don't stop|strong|വേദന|നിർത്തരുത്|വിടരുത്|വിട്ടുകൊടുക്ക/i;
    expect(kind.filter(({ en, ml }) => wrong.test(`${en} ${ml}`))).toEqual([]);
  });

  it('never praise what the app cannot see, and never promise that something heals', () => {
    const wrong = /form|control|perfect|exactly|heal|recover|energy|knee|സുഖമാക|(?<!ബുദ്ധി)മുട്ട/i;
    expect(kind.filter(({ en, ml }) => wrong.test(`${en} ${ml}`))).toEqual([]);
  });

  it('have the name of the coach in two sentences only: another name needs no more new sounds', () => {
    const named = [...Object.values<Phrase>(lines), ...kind].filter(({ en }) =>
      en.includes(COACH.en),
    );
    expect(named).toEqual([lines.introduction, packs.start[3]]);
    for (const { ml } of named) expect(ml).toContain(COACH.ml);
  });

  it('are whole sentences, and different ones', () => {
    for (const language of LANGUAGES) {
      const all = [...Object.values<Phrase>(lines), ...kind].map((line) => line[language]);
      expect(all.filter((text) => !/[.!?]$/.test(text))).toEqual([]);
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it('count every time that somebody can choose', () => {
    expect(MOST_TIMES).toBe(LIMITS.reps.max);
  });

  it('join the numbers in Malayalam as people say them', () => {
    const said = (...times: number[]) => times.map((n) => timeText(n, 'ml')).join(' ');
    expect(said(1, 2, 3, 10, 20)).toBe('ഒന്നാമത്തേത്. രണ്ടാമത്തേത്. മൂന്നാമത്തേത്. പത്താമത്തേത്. ഇരുപതാമത്തേത്.');
    expect(said(21, 22, 23, 24, 25)).toBe(
      'ഇരുപത്തൊന്നാമത്തേത്. ഇരുപത്തിരണ്ടാമത്തേത്. ഇരുപത്തിമൂന്നാമത്തേത്. ഇരുപത്തിനാലാമത്തേത്. ഇരുപത്തഞ്ചാമത്തേത്.',
    );
    expect(said(36, 37, 48, 49, 50)).toBe(
      'മുപ്പത്താറാമത്തേത്. മുപ്പത്തേഴാമത്തേത്. നാൽപ്പത്തെട്ടാമത്തേത്. നാൽപ്പത്തൊമ്പതാമത്തേത്. അമ്പതാമത്തേത്.',
    );
  });
});
