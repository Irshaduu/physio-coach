/** The phone app and the server agree on limits, exercises and texts. */
import { existsSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { LIMITS, READY, STARTING_NUMBERS } from './db';
import { db } from './db/schema';
import { newId } from './id';
import { fillPhone } from './sample';
import { en } from './text/en';
import { ml } from './text/ml';
import { NAMES } from './text/names';
import { privacy } from './text/privacy';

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

describe('the ready-made exercises', () => {
  it('are a hundred, with fixed IDs, both languages and a picture', () => {
    expect(new Set(READY.map((workout) => workout.id)).size).toBe(100);
    expect(READY.find(({ id }) => id === '706f5222-1f8c-537f-a2ed-46c2af054706')).toMatchObject({
      photo_url: '/library/quad-set.svg',
      body_part: 'knee',
      mine: false,
    });
    for (const workout of READY) {
      expect(workout.name_ml && workout.description_ml && workout.description).toBeTruthy();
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

describe('texts', () => {
  /** Every text with its key, also those in lists, and those that are made with numbers. */
  function all(text: unknown, key: string): [string, string][] {
    if (typeof text === 'string') return [[key, text]];
    if (typeof text === 'function') return [[key, text(2, 2, 2, 2, 2)]];
    return Object.entries(text as object).flatMap(([name, each]) => all(each, `${key} ${name}`));
  }

  /**
   * Short words that people say in English when they speak Malayalam. Somebody who grew up with it has
   * chosen each of them, so none may come by itself.
   */
  const IN_ENGLISH = [
    ...['Home', 'Progress', 'Profile', 'Privacy', 'Pause', 'Skip', 'Stop', 'OK', 'Back', 'Undo'],
    ...['Sign in', 'Sign out', 'Username', 'Password', 'Average', 'History', 'Update now'],
    ...['Theme', 'Dark', 'Light', 'Auto'],
  ];

  it('are all there in Malayalam, except for some short words', () => {
    const malayalam = new Map(all(ml, ''));
    for (const [key, words] of all(en, '')) {
      if (!/[a-z]/i.test(words) || IN_ENGLISH.includes(malayalam.get(key) ?? '')) continue;
      expect(malayalam.get(key), key).toMatch(/[\u0d00-\u0d7f]/);
    }
    expect(malayalam.size).toBe(all(en, '').length);
  });

  it('write every name in the same way as in English', () => {
    const english = [...all(en, ''), ...all(privacy.en, '')];
    const malayalam = new Map([...all(ml, ''), ...all(privacy.ml, '')]);
    for (const [key, words] of english) {
      for (const name of NAMES) {
        if (words.includes(name)) expect(malayalam.get(key), key).toContain(name);
      }
    }
  });

  it('about privacy are there in both languages, and say the same things', () => {
    expect(privacy.ml.parts).toHaveLength(privacy.en.parts.length);
    for (const words of privacy.ml.parts.flat()) expect(words).toMatch(/[\u0d00-\u0d7f]/);
  });

  it('never use one Malayalam word for two different things', () => {
    for (const away of [ml.remove_photo, ml.take_off, ml.take_out, ml.delete]) {
      expect(away).not.toContain(ml.change);
    }
    for (const together of [
      [ml.stop, ml.pause, ml.continue, ml.skip, ml.go_back, ml.back],
      [ml.hold, ml.keep_moving, ml.slowly, ml.relax, ml.rest, ml.other_side, ml.get_ready],
      [ml.reps, ml.hold_seconds, ml.move_seconds, ml.rest_seconds],
      [ml.start, ml.continue],
      [ml.up, ml.down, ml.take_out, ml.delete, ml.change, ml.add],
      [ml.take_photo, ml.choose_photo, ml.remove_photo],
      [ml.add_to_plan, ml.in_plan, ml.take_off],
    ]) {
      expect(new Set(together).size, together.join(', ')).toBe(together.length);
    }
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
