/** The phone app and the server agree on limits, workouts and texts. */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { LIMITS, READY, STARTING_NUMBERS } from './db';
import { db } from './db/schema';
import { newId } from './id';
import { fillPhone } from './sample';
import { en } from './text/en';
import { ml } from './text/ml';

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

describe('the ready-made workouts', () => {
  it('are nine, with fixed IDs, both languages and a picture', () => {
    expect(new Set(READY.map((workout) => workout.id)).size).toBe(9);
    expect(READY[0]).toMatchObject({
      id: '706f5222-1f8c-537f-a2ed-46c2af054706',
      body_part: 'knee',
    });
    for (const workout of READY) {
      expect(workout.name_ml && workout.description_ml && workout.description).toBeTruthy();
      expect(existsSync(`public${workout.photo_url}`)).toBe(true);
    }
    expect(STARTING_NUMBERS).toEqual({ reps: 20, hold_seconds: 10, rest_seconds: 5 });
  });
});

describe('texts', () => {
  it('are all there in Malayalam', () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      const say = ml[key] as string | ((...args: unknown[]) => string);
      expect(typeof say === 'function' ? say('x') : say).toMatch(/[\u0d00-\u0d7f]/);
    }
  });
});

it('never uses one Malayalam word for two different things', () => {
  expect(ml.remove_photo).not.toContain(ml.change);
  expect(ml.go_back).not.toBe(ml.back);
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
    expect(await db.list.count()).toBe(5);
    expect(await db.sessions.count()).toBe(9);
  });
});
