import type { Scene } from '../scene.ts';
import { LYING, MAT, ON_SIDE } from './basics.ts';

export const scenes: Record<string, Scene> = {
  clamshell: {
    things: [MAT],
    view: { turn: 20, down: 20 },
    poses: [ON_SIDE, { ...ON_SIDE, legL: { ankle: [0.42, 0.155, 0.03], knee: [0.2, 1.3, 1] } }],
    feel: [{ joint: 'hipL', plus: [-0.02, 0.04, -0.02], r: 0.12 }],
    arrows: [{ joint: 'kneeL', beside: [0.02, 0.1] }],
    frame: LYING,
  },
};
