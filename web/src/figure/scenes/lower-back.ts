import type { Scene } from '../scene.ts';
import { KNEES_BENT, LYING, MAT, MAT_TOP } from './basics.ts';

export const scenes: Record<string, Scene> = {
  bridge: {
    things: [MAT],
    view: { turn: 12, down: 14 },
    poses: [
      KNEES_BENT,
      // The shoulders stay on the floor, so the neck is what holds still.
      {
        ...KNEES_BENT,
        hips: undefined,
        pin: { joint: 'neck', to: [-0.39, MAT_TOP + 0.1, 0] },
        tip: -116,
        neck: [24],
      },
    ],
    feel: [{ joint: 'hipR', plus: [-0.04, -0.03, 0.06], r: 0.14 }],
    arrows: [{ joint: 'hips', beside: [-0.02, 0.2] }],
    frame: LYING,
  },
};
