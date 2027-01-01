/** The phone app and the server agree on limits and exercises. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { LIMITS, READY, STARTING_NUMBERS } from './db';
import { db } from './db/schema';
import { newId } from './id';
import { fillPhone } from './sample';
import { SERIOUS } from './screens/answers';
import { MOST } from './screens/ask-ai';
import { groupsOf, type Topic } from './text/answers';
import { LANGUAGES } from './text/languages';

const openapi = JSON.parse(readFileSync('../server/openapi.json', 'utf8'));
const field = (schema: string, name: string) => openapi.components.schemas[schema].properties[name];

describe('limits', () => {
  it('are the same on both sides', () => {
    expect(field('WorkoutIn', 'name').maxLength).toBe(LIMITS.name);
    expect(field('WorkoutIn', 'description').maxLength).toBe(LIMITS.description);
    expect(field('MeChange', 'name').anyOf[0].maxLength).toBe(LIMITS.person);
    for (const name of ['reps', 'hold_seconds', 'rest_seconds'] as const) {
      const { minimum, maximum } = field('ListRow', name);
      expect({ min: minimum, max: maximum }).toEqual(LIMITS[name]);
    }
  });
});

describe('Jessie', () => {
  it('has an answer on the phone for everything that the AI may name', async () => {
    const { ask } = await LANGUAGES.en.ask();
    const { alarm, topic } = openapi.components.schemas.Answer.properties;
    const dangers = SERIOUS.concat('none' as Topic);
    expect(alarm.enum.sort()).toEqual(dangers.sort());
    const others = groupsOf(ask).flatMap((group) => Object.keys(group) as Topic[]);
    expect(topic.enum.sort()).toEqual(
      [...others.filter((each) => !SERIOUS.includes(each)), 'none'].sort(),
    );
  });

  it('takes from a question what the phone sends', () => {
    const { words, before, plan } = openapi.components.schemas.Question.properties;
    expect([words.maxLength, before.maxItems, plan.maxItems]).toEqual([
      MOST.words,
      MOST.before,
      MOST.plan,
    ]);
  });
});

describe('the ready-made exercises', () => {
  it('are a hundred, with fixed IDs and a picture', () => {
    expect(new Set(READY.map((workout) => workout.id)).size).toBe(100);
    expect(READY.find(({ id }) => id === '706f5222-1f8c-537f-a2ed-46c2af054706')).toMatchObject({
      photo_url: '/library/quad-set.svg',
      body_part: 'knee',
      mine: false,
    });
    for (const workout of READY) {
      expect(workout.description).toBeTruthy();
      expect(existsSync(`public${workout.photo_url}`)).toBe(true);
    }
    expect(STARTING_NUMBERS).toEqual({
      ...{ reps: 10, hold_seconds: 5, rest_seconds: 3 },
      both_sides: false,
    });
  });

  it('have their pictures without internet, too', () => {
    const kept = readFileSync('vite.config.ts', 'utf8').match(/globPatterns: \[(.*?)\]/s)?.[1];
    const kinds = new Set(READY.map(({ photo_url }) => extname(photo_url ?? '')));
    for (const kind of kinds) expect(kept).toContain(`'library/*${kind}'`);
  });
});

describe('the folders with pictures and sounds', () => {
  it('are known to the host: it keeps the files, and what is missing there is no page', () => {
    const { rewrites, headers } = JSON.parse(readFileSync('../vercel.json', 'utf8'));
    const { source: pages } = rewrites.at(-1);
    const { source: kept } = headers.find(({ source }: { source: string }) =>
      /library/.test(source),
    );
    const inPublic = readdirSync('public', { withFileTypes: true });
    const folders = inPublic.filter((each) => each.isDirectory()).map(({ name }) => name);
    expect(folders.filter((name) => !pages.includes(`${name}/`) || !kept.includes(name))).toEqual(
      [],
    );
  });
});

describe('IDs', () => {
  it('are also made where the browser has no randomUUID', () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });
    const id = newId();
    vi.unstubAllGlobals();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe('npm run sample', () => {
  it('fills an empty phone, and only an empty one', async () => {
    await fillPhone();
    await fillPhone();
    expect(await db.list.count()).toBe(7);
    expect(await db.sessions.count()).toBe(9);
  });
});
