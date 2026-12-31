import { BODY_PARTS, EXERCISES, SETS } from '../../library';
import type { LanguageFile } from '../types';
import { coach } from './coach';
import { privacy } from './privacy';
import { screens } from './screens';
import { search } from './search';

export const words: LanguageFile = {
  screens,
  coach,
  privacy,
  search,
  library: {
    body_parts: Object.fromEntries(BODY_PARTS.map(({ id, name }) => [id, name])),
    sets: Object.fromEntries(SETS.map((set) => [set.id, set])),
    exercises: Object.fromEntries(EXERCISES.map((exercise) => [exercise.slug, exercise])),
  },
};
