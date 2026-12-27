/** What everybody relies on: the screens, the coach, the voice and the plans on people's phones. */
import { describe, expect, it } from 'vitest';
import type { Numbers } from '../api/types';
import { LIMITS } from '../db/limits';
import { en } from '../text/en';
import {
  BODY_PARTS,
  EXERCISES,
  type Exercise,
  exerciseOf,
  exercisesOf,
  SETS,
  STARTING_NUMBERS,
} from '.';

/** The exercises for which something is not true. The list says at once which ones. */
const wrong = (isRight: (exercise: Exercise) => boolean) =>
  EXERCISES.filter((exercise) => !isRight(exercise)).map(({ slug }) => slug);
const twice = (all: string[]) => all.filter((each, index) => all.indexOf(each) !== index);
const isText = (text: string) => text.trim().length > 0 && text === text.trim();
const isMalayalam = (text: string) => isText(text) && /[\u0d00-\u0d7f]/.test(text);
const fits = (numbers: Numbers) =>
  (['reps', 'hold_seconds', 'rest_seconds'] as const).every((key) => {
    const { min, max } = LIMITS[key];
    return Number.isInteger(numbers[key]) && numbers[key] >= min && numbers[key] <= max;
  });

describe('the exercises', () => {
  it('are a hundred, and no two are the same', () => {
    expect(EXERCISES).toHaveLength(100);
    expect(twice(EXERCISES.map(({ id }) => id))).toEqual([]);
    expect(twice(EXERCISES.map(({ slug }) => slug))).toEqual([]);
    expect(twice(EXERCISES.map(({ name }) => name))).toEqual([]);
    expect(wrong(({ id }) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id))).toEqual([]);
    expect(wrong(({ slug }) => /^[a-z]+(-[a-z]+)*$/.test(slug))).toEqual([]);
  });

  it('keep the IDs that they have in people’s plans since the first version', () => {
    const first = {
      'quad-set': '706f5222-1f8c-537f-a2ed-46c2af054706',
      'heel-prop': 'bea0266d-f01c-5150-8c9b-420a2b95e252',
      'short-arc-quad': '3ea7a544-8d52-5c35-92b4-9150ffeab735',
      'straight-leg-raise': '63053f00-9dab-5ac7-8a4a-71e6173a5c5a',
      'side-lying-leg-raise': '8a52c781-09f4-5878-babf-2e03e6b5084d',
      'heel-slide': 'bc074936-122a-574f-a30f-d08d637cb535',
      'prone-leg-raise': '0f4feac0-70a4-545a-9241-cb6f42a9013f',
      'assisted-knee-extension': '2af12224-a064-5c9a-a537-de5a5d0a3c4f',
      'assisted-knee-flexion': 'a0edef47-45de-5f37-a943-9f7da919220f',
    };
    for (const [slug, id] of Object.entries(first)) expect(exerciseOf(id)?.slug).toBe(slug);
  });

  it('say everything in English, and briefly', () => {
    expect(wrong(({ name, also }) => isText(name) && isText(also))).toEqual([]);
    expect(wrong(({ feel, careful }) => isText(feel) && isText(careful))).toEqual([]);
    expect(wrong(({ steps }) => steps.length > 1 && steps.every(isText))).toEqual([]);
    expect(wrong(({ description }) => isText(description))).toEqual([]);
    expect(wrong(({ name }) => name.length <= LIMITS.name)).toEqual([]);
    expect(wrong(({ description }) => description.length <= LIMITS.description)).toEqual([]);
  });

  it('need only things that have a word', () => {
    expect(wrong(({ needs }) => needs.every((need) => need in en.need))).toEqual([]);
  });

  it('suggest numbers that the app allows', () => {
    expect(wrong(({ suggested }) => fits(suggested))).toEqual([]);
    expect(fits(STARTING_NUMBERS)).toBe(true);
  });

  it('are for both sides only where there are two', () => {
    expect(wrong(({ sided, suggested }) => sided || !suggested.both_sides)).toEqual([]);
    expect(EXERCISES.some(({ suggested }) => suggested.both_sides)).toBe(true);
    expect(STARTING_NUMBERS.both_sides).toBe(false);
  });

  it('are held, or move in a way that the coach knows', () => {
    const known = [undefined, 'back', 'round', 'slow'];
    expect(wrong(({ moves }) => known.includes(moves))).toEqual([]);
  });
});

describe('the parts of the body', () => {
  it('are ten, in their order, and each has exercises', () => {
    expect(BODY_PARTS.map(({ position }) => position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const used = new Set(EXERCISES.map(({ body_part }) => body_part));
    expect([...used].sort()).toEqual(BODY_PARTS.map(({ id }) => id).sort());
    expect(BODY_PARTS.every(({ name, name_ml }) => isText(name) && isMalayalam(name_ml))).toBe(
      true,
    );
  });
});

describe('the ready sets', () => {
  it('hold at least two exercises, all of which exist, and none twice', () => {
    expect(twice(SETS.map(({ id }) => id))).toEqual([]);
    for (const set of SETS) {
      expect(exercisesOf(set).map(({ slug }) => slug)).toEqual(set.workouts);
      expect(set.workouts.length, set.id).toBeGreaterThan(1);
      expect(twice(set.workouts), set.id).toEqual([]);
    }
  });

  it('have a name and a note, and at least one for each part of the body', () => {
    expect(SETS.every(({ name, note }) => isText(name) && isText(note))).toBe(true);
    const parts = new Set(SETS.map(({ body_part }) => body_part));
    expect([...parts].sort()).toEqual(BODY_PARTS.map(({ id }) => id).sort());
  });
});

describe('in Malayalam', () => {
  it('nothing is missing, and the coach can say it in one breath', () => {
    const texts = ({ name_ml, description_ml, feel_ml, careful_ml, steps_ml }: Exercise) => [
      name_ml,
      description_ml,
      feel_ml,
      careful_ml,
      ...steps_ml,
    ];
    expect(wrong((exercise) => texts(exercise).every(isMalayalam))).toEqual([]);
    expect(wrong(({ steps, steps_ml }) => steps_ml.length === steps.length)).toEqual([]);
    expect(wrong(({ name_ml }) => name_ml.length <= LIMITS.name)).toEqual([]);
    expect(wrong(({ description_ml }) => description_ml.length <= LIMITS.description)).toEqual([]);
    expect(twice(EXERCISES.map(({ name_ml }) => name_ml))).toEqual([]);
  });

  it('the ready sets have a name and a note, too', () => {
    const without = SETS.filter(
      ({ name_ml, note_ml }) => !isMalayalam(name_ml) || !isMalayalam(note_ml),
    );
    expect(without.map(({ id }) => id)).toEqual([]);
  });
});
