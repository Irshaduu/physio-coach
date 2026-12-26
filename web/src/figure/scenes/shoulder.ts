import type { Pose } from '../pose.ts';
import type { Scene } from '../scene.ts';
import { stand } from './basics.ts';

/** Elbows at the sides, bent, the hands turned out by so many degrees. */
const turned = (turn: number): Pose => {
  const arm = { raise: 3, to: 60, bend: 88, turn, fist: 0.9, palm: 90 };
  return { ...stand(0), armL: arm, armR: arm };
};

export const scenes: Record<string, Scene> = {
  'band-pull-apart': {
    view: { down: 16 },
    things: [{ band: [{ joint: 'palmL' }, { joint: 'palmR' }], near: 0.1 }],
    poses: [turned(-8), turned(52)],
    feel: [
      { joint: 'shoulderL', plus: [0, 0, -0.02], r: 0.1 },
      { joint: 'shoulderR', plus: [0, 0, -0.02], r: 0.1 },
    ],
    arrows: [
      { joint: 'palmL', beside: [0.05, 0.09] },
      { joint: 'palmR', beside: [-0.05, 0.09] },
    ],
    frame: { at: [0, 1.12], wide: 1.6 },
  },
};
