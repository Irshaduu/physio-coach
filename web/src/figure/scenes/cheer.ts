import type { V } from '../math.ts';
import type { Place, Pose } from '../pose.ts';
import type { Scene } from '../scene.ts';
import type { Thing } from '../things.ts';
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

const head = (...plus: V): Place => ({ joint: 'head', plus });
/** With it she is the helper of the app, and not the one who shows an exercise. */
const HEADSET: Thing[] = [
  {
    band: [
      head(0.122, 0, 0),
      head(0.112, 0.078, 0.02),
      head(0.06, 0.134, 0.03),
      head(-0.018, 0.146, 0.03),
      head(-0.086, 0.108, 0.02),
      head(-0.122, 0.022, 0),
    ],
    of: 'green',
    width: 5.5,
    near: 0.13,
  },
  { ball: head(0.122, -0.016, 0), r: 0.029, of: 'green', near: 0.16 },
  { ball: head(-0.121, 0.004, 0), r: 0.026, of: 'green', near: 0.16 },
  {
    band: [head(0.122, -0.034, 0.02), head(0.104, -0.08, 0.06), head(0.058, -0.096, 0.1)],
    of: 'green',
    width: 3.4,
    near: 0.2,
  },
  { ball: head(0.054, -0.096, 0.105), r: 0.0125, of: 'green', near: 0.22 },
];

/** One side of the wave: how far the hand leans out, and how much higher it is. */
const hello = (out: number, up = 0): Pose => ({
  ...stand(0),
  head: [0, 6, -7],
  armR: {
    hand: [-0.21 - 0.03 * out, 1.425 + up, 0.25],
    elbow: [-0.8, -1, 0],
    thumb: [1, 0, 0],
    along: [0.1 - 0.32 * out, 1, 0.1],
    fingers: { spread: 0.8, thumb: [0.072, 0.084, 0.004] },
  },
});

/** Jessie waves: "I am here". */
export const HELLO: Scene = {
  poses: [hello(0), hello(1)],
  moves: 'back',
  pace: 1000,
  view: { turn: 8, down: 3 },
  frame: { at: [-0.09, 1.45], wide: 0.86 },
  things: HEADSET,
};

/** The same from close by, for her button. A picture, so nothing moves. */
export const HELLO_NEAR: Scene = {
  ...HELLO,
  poses: [hello(0.45, 0.05)],
  frame: { at: [-0.075, 1.485], wide: 0.74 },
};
