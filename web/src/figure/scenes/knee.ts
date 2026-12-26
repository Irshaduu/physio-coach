import type { Scene } from '../scene.ts';
import { bentLeg, LYING, MAT, ON_BACK } from './basics.ts';

const BESIDE_BENT = { ...ON_BACK, legL: bentLeg('L') };

export const scenes: Record<string, Scene> = {
  'straight-leg-raise': {
    things: [MAT],
    view: { turn: 12, down: 14 },
    poses: [
      { ...BESIDE_BENT, legR: { raise: 0, foot: 5 } },
      { ...BESIDE_BENT, legR: { raise: 42, foot: 10 } },
    ],
    feel: [{ joint: 'hipR', to: 'kneeR', part: 0.6, plus: [-0.02, 0.04, 0.05], r: 0.13 }],
    arrows: [{ joint: 'heelR', beside: [0.12, -0.02] }],
    frame: LYING,
  },
};
