import type { Pose } from '../pose.ts';
import type { Scene } from '../scene.ts';
import { stand } from './basics.ts';

const glad = (up: number): Pose => ({
  ...stand(0),
  hips: [0, 0.905 + 0.075 * up, 0],
  legL: { ankle: [0.1 + 0.05 * up, 0.066 + 0.075 * up, 0], knee: [0.3, 0, 1], foot: -28 * up },
  legR: { ankle: [-0.1 - 0.05 * up, 0.066 + 0.075 * up, 0], knee: [-0.3, 0, 1], foot: -28 * up },
  armL: { raise: 125 + 25 * up, to: 82, bend: 35 - 25 * up, fist: 0.9 },
  armR: { raise: 125 + 25 * up, to: 82, bend: 35 - 25 * up, fist: 0.9 },
});

/** The coach is glad with you. */
export const CHEER: Scene = {
  poses: [glad(0), glad(1)],
  moves: 'back',
  pace: 1100,
  frame: { at: [0, 1], wide: 2.9 },
};

/** The coach's face. */
export const PORTRAIT: Scene = {
  poses: [{ ...stand(0), head: [0, 5, 0] }],
  view: { turn: 14, down: 4 },
  frame: { at: [0.01, 1.47], wide: 0.68 },
};
