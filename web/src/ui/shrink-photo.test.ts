import { expect, it } from 'vitest';
import { sizeFor } from './shrink-photo';

it('a photo gets at most 1280 on its longer side, and is never made bigger', () => {
  expect(sizeFor(4000, 3000)).toEqual({ width: 1280, height: 960 });
  expect(sizeFor(3000, 4000)).toEqual({ width: 960, height: 1280 });
  expect(sizeFor(640, 480)).toEqual({ width: 640, height: 480 });
  expect(sizeFor(20000, 5)).toEqual({ width: 1280, height: 1 });
});
