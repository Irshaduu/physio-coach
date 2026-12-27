import { readdirSync, statSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { READY } from '../db';
import { lines, numbers, type Phrase } from './lines';

const SOUNDS = 'public/voice/ml';
/** The files that every session needs. */
const GENERAL = [...new Set([...Object.values(lines).map(({ ml }) => ml), ...numbers.map(String)])];

/** A phone with an empty place for files, and an internet that has every file. */
async function phone({ cache = true, internet = true } = {}) {
  vi.resetModules();
  const kept = new Map<string, Response>();
  const store = {
    match: async (address: string): Promise<Response | undefined> => kept.get(address)?.clone(),
    put: async (address: string, answer: Response): Promise<void> => void kept.set(address, answer),
    keys: async () => [...kept.keys()].map((address) => ({ url: `http://phone${address}` })),
    delete: async ({ url }: { url: string }) => kept.delete(url.replace('http://phone', '')),
  };
  vi.stubGlobal('caches', cache ? { open: async () => store } : undefined);
  const asked = vi.fn(async (address: string) => {
    if (!internet) throw new TypeError('no internet');
    return new Response(`sound of ${address}`, { headers: { 'Content-Type': 'audio/mpeg' } });
  });
  vi.stubGlobal('fetch', asked);
  const clips = await import('./clips');
  return { ...clips, kept, store, asked };
}

afterEach(() => vi.unstubAllGlobals());

describe('the Malayalam files', () => {
  it('are there for every text, with none left over', async () => {
    const { FIXED, clipFile } = await phone();
    const files = [...FIXED].map(clipFile);
    expect(new Set(files).size).toBe(FIXED.size);
    expect(readdirSync(SOUNDS).sort()).toEqual(files.sort());
  });

  it('hold a sound, and are small, all the more what everybody loads', async () => {
    const { clipFile } = await phone();
    const size = (file: string) => statSync(`${SOUNDS}/${file}`).size;
    const sizes = readdirSync(SOUNDS).map(size);
    expect(Math.min(...sizes)).toBeGreaterThan(1000);
    expect(Math.max(...sizes)).toBeLessThan(80 * 1024);
    const general = GENERAL.reduce((sum, text) => sum + size(clipFile(text)), 0);
    expect(general).toBeLessThan(1024 * 1024);
  });
});

describe('keeping them on the phone', () => {
  it('gets each file once, and then works without internet', async () => {
    const { fixedClip, loadFixedClips, clipFile, asked, kept } = await phone();
    await Promise.all([loadFixedClips([]), loadFixedClips([])]);
    expect(asked).toHaveBeenCalledTimes(GENERAL.length);
    expect(kept.size).toBe(GENERAL.length);
    asked.mockRejectedValue(new TypeError('no internet'));
    await loadFixedClips([]);
    const sound = new TextDecoder().decode(await fixedClip(lines.hold.ml));
    expect(sound).toContain(clipFile(lines.hold.ml));
    expect(asked).toHaveBeenCalledTimes(GENERAL.length);
  });

  it('gets the names of my workouts only, also of one that is added while it loads', async () => {
    const { loadFixedClips, kept } = await phone();
    const [mine, added] = READY.map(({ id }) => id) as [string, string];
    const loading = loadFixedClips([mine]);
    await loadFixedClips([mine, added]);
    await loading;
    expect(kept.size).toBe(GENERAL.length + 4); // two names and two descriptions
  });

  it('forgets the files of old texts', async () => {
    const { loadFixedClips, kept } = await phone();
    kept.set('/voice/ml/00000000.mp3', new Response('old'));
    await loadFixedClips([]);
    expect(kept.has('/voice/ml/00000000.mp3')).toBe(false);
  });

  it('does without a place on the phone', async () => {
    const { fixedClip, loadFixedClips, asked } = await phone({ cache: false });
    await loadFixedClips([]);
    expect((await fixedClip(lines.hold.ml)).byteLength).toBeGreaterThan(0);
    expect(asked).toHaveBeenCalledTimes(GENERAL.length);
  });

  it('gives up quietly without internet and tries again the next time', async () => {
    const { fixedClip, loadFixedClips, asked } = await phone({ internet: false });
    await loadFixedClips([]);
    expect(asked).toHaveBeenCalledTimes(1);
    await expect(fixedClip(lines.hold.ml)).rejects.toThrow();
    asked.mockResolvedValue(new Response('x', { headers: { 'Content-Type': 'audio/mpeg' } }));
    expect((await fixedClip(lines.hold.ml)).byteLength).toBe(1);
  });

  it('gives the sound also when keeping it hangs', async () => {
    const { fixedClip, store } = await phone();
    store.put = () => new Promise(() => {});
    expect((await fixedClip(lines.hold.ml)).byteLength).toBeGreaterThan(0);
  });

  it('asks the internet when the kept file cannot be read', async () => {
    const { fixedClip, store, asked } = await phone();
    const broken = { arrayBuffer: () => Promise.reject(new Error('NotReadableError')) };
    store.match = async () => broken as unknown as Response;
    expect((await fixedClip(lines.hold.ml)).byteLength).toBeGreaterThan(0);
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it('does not take a web page for a sound', async () => {
    const { fixedClip, asked, kept } = await phone();
    asked.mockResolvedValue(new Response('<html>', { headers: { 'Content-Type': 'text/html' } }));
    await expect(fixedClip(lines.hold.ml)).rejects.toThrow();
    expect(kept.size).toBe(0);
  });
});

describe('the lines', () => {
  const all: [string, Phrase][] = Object.entries(lines);
  const encouraging = all.filter(([, line]) => line.when);

  it('never tell anybody to go on in spite of pain or tiredness', () => {
    const wrong =
      /pain|hurt|burn|discomfort|push|quit|give up|keep going|don't stop|വേദന|നിർത്തരുത്|വിടരുത്|വിട്ടുകൊടുക്ക/i;
    const found = encouraging.filter(([, { en, ml }]) => wrong.test(`${en} ${ml}`));
    expect(found.map(([id]) => id)).toEqual([]);
  });

  it('name the knee only where it is marked', () => {
    const naming = all.filter(([, { en, ml }]) => /knee/i.test(en) || /മുട്ട/.test(ml));
    const marked = all.filter(([, line]) => line.body_part === 'knee');
    expect(naming).toEqual(marked);
  });

  it('have enough choice for every body part at every stage', () => {
    for (const when of ['early', 'middle', 'late']) {
      const general = encouraging.filter(([, line]) => line.when === when && !line.body_part);
      expect(general.length).toBeGreaterThan(5);
    }
  });
});
