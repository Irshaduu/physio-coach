import type { V } from '../math.ts';
import type { Arm, Leg, Pose } from '../pose.ts';
import type { Scene } from '../scene.ts';
import type { Thing } from '../things.ts';
import { KNEES_BENT, MAT, stand } from './basics.ts';

/** A hand that lies flat: its fingers are straight. */
const FLAT = { fist: -0.05 };

// --- Beside a chair, looking to the viewer. The right hand is lightly on its back. -------------

const BESIDE_CHAIR: Thing = { chair: [-0.63, 0, 0], turned: -90 };
const ON_CHAIR: Arm = {
  hand: [-0.4, 0.895, 0.02],
  elbow: [-0.6, -0.3, -1],
  along: [-0.75, -0.12, 0.65],
  thumb: [0.65, 0, 0.75],
  fist: 0.3,
};
/** A leg in the air: `knee` says how far it is lifted, 0 is a foot on the floor. */
const lifted = (x: number, height: number, ahead: number): Leg => ({
  ankle: [x, 0.066 + height, ahead],
  knee: [0, 0, 1],
  foot: height ? -12 : 0,
});

// --- On one line, looking to the right, the wall on the far side -------------------------------

/** From the heel of one foot to the heel of the next one, when they touch. */
const STEP = 0.292;
const LONG_WALL: Thing = { box: [0, 0, -0.52], size: [2.1, 2, 0.05], of: 'wall', near: -2 };
const nearWall = (x: number): Arm => ({
  hand: [x + 0.12, 1.12, -0.455],
  elbow: [-0.6, -1, -0.2],
  along: [0.25, 1, 0],
  thumb: [-1, 0.25, 0],
  ...FLAT,
});
/** Feet on the line. L and R: where they are, how high they are lifted and how far beside it. */
const onLine = (x: number, L: V, R: V, y = 0.898): Pose => ({
  hips: [x, y, 0],
  face: 90,
  legL: { stand: L, out: 0 },
  legR: { stand: R, out: 0 },
  armL: nearWall(x),
  armR: { raise: 14, to: 80, bend: 14 },
});

/** Steps to the side: the middle of the body, and how high each foot is. */
const sideways = (x: number, L: number, R: number, highL = 0, highR = 0): Pose => ({
  hips: [x, 0.905 - 0.03 * (L - R > 0.3 ? 1 : 0), 0],
  legL: { stand: [L, highL, 0] },
  legR: { stand: [R, highR, 0] },
});

/** On the back, one hand on the belly and one on the chest. `air`: breathed in (1) or out (0). */
const breathing = (air: 0 | 1): Pose => ({
  ...KNEES_BENT,
  belly: air,
  armR: {
    hand: [-0.13, 0.225 + 0.035 * air, 0.16],
    elbow: [0, -1, 1],
    along: [0.1, 0.1, -1],
    thumb: [-1, 0, 0],
    fist: 0.05,
  },
  armL: {
    hand: [-0.27, 0.235, -0.13],
    elbow: [0.1, -1, -1],
    along: [0.05, 0.05, 1],
    thumb: [-1, 0, 0],
    fist: 0.05,
  },
});

export const scenes: Record<string, Scene> = {
  'stand-on-one-leg': {
    things: [BESIDE_CHAIR],
    view: { turn: 24, down: 10 },
    poses: [
      { ...stand(0), armR: ON_CHAIR, legL: lifted(0.09, 0, 0) },
      { ...stand(0), hips: [-0.04, 0.914, 0], armR: ON_CHAIR, legL: lifted(0.09, 0.13, 0.22) },
    ],
    feel: [
      { joint: 'ankleR', plus: [0, 0.03, 0.03], r: 0.09 },
      { joint: 'hipR', plus: [-0.04, 0, 0.03], r: 0.11 },
    ],
    arrows: [{ joint: 'heelL', beside: [0.16, 0] }],
    frame: { at: [-0.2, 0.84], wide: 2.4 },
  },

  'tandem-stand': {
    who: 'him',
    things: [LONG_WALL],
    view: { turn: 32, down: 12 },
    poses: [
      { ...onLine(-0.146, [-0.146, 0, 0], [-0.146, 0, 0.18], 0.914), hips: [-0.146, 0.914, 0.09] },
      { ...onLine(-0.07, [-0.146, 0, 0], [0.02, 0.06, 0.1]), hips: [-0.07, 0.905, 0.045] },
      onLine(0, [-0.146, 0, 0], [0.146, 0, 0]),
    ],
    feel: [{ joint: 'ankleR', plus: [0, 0.04, 0.03], r: 0.09 }],
    arrows: [{ joint: 'toeR', beside: [0.04, -0.1] }],
    frame: { at: [0, 0.84], wide: 2.4 },
  },

  'march-on-the-spot': {
    moves: 'back',
    pace: 3200,
    things: [BESIDE_CHAIR],
    view: { turn: 32, down: 9 },
    poses: [
      {
        ...stand(0),
        hips: [0.03, 0.914, 0],
        armR: ON_CHAIR,
        armL: { raise: 26, to: 0, bend: 24 },
        legL: lifted(0.09, 0, 0),
        legR: lifted(-0.09, 0.36, 0.36),
      },
      {
        ...stand(0),
        armR: ON_CHAIR,
        armL: { raise: 4, to: 0, bend: 14 },
        legL: lifted(0.09, 0, 0),
        legR: lifted(-0.09, 0, 0),
      },
      {
        ...stand(0),
        hips: [-0.03, 0.914, 0],
        armR: ON_CHAIR,
        armL: { raise: -14, to: 0, bend: 10 },
        legL: lifted(0.09, 0.36, 0.36),
        legR: lifted(-0.09, 0, 0),
      },
    ],
    feel: [{ joint: 'hipL', plus: [0, 0.02, 0.09], r: 0.11 }],
    arrows: [{ joint: 'kneeL', beside: [0.1, 0.06], from: 0.55, both: true }],
    frame: { at: [-0.18, 0.84], wide: 2.4 },
  },

  'side-steps': {
    who: 'him',
    moves: 'back',
    pace: 5000,
    things: [{ box: [0, 0, -0.42], size: [2.1, 2, 0.05], of: 'wall', near: -2 }],
    view: { turn: 10, down: 12 },
    poses: [
      sideways(-0.24, -0.18, -0.3),
      sideways(-0.14, 0.08, -0.3, 0.07),
      sideways(0, 0.24, -0.24 - 0.06),
      sideways(0.14, 0.3, -0.02, 0, 0.07),
      sideways(0.24, 0.3, 0.18),
    ],
    feel: [
      { joint: 'hipL', plus: [0.04, 0, 0.03], r: 0.11 },
      { joint: 'hipR', plus: [-0.04, 0, 0.03], r: 0.11 },
    ],
    arrows: [
      {
        way: [
          [-0.3, 0, 0.32],
          [0.3, 0, 0.32],
        ],
        both: true,
      },
    ],
    frame: { at: [0, 0.82], wide: 2.4 },
  },

  'heel-to-toe-walk': {
    moves: 'back',
    pace: 7000,
    things: [LONG_WALL, { box: [0, 0, 0], size: [1.7, 0.004, 0.05], of: 'cloth', near: -1.5 }],
    view: { turn: 26, down: 13 },
    poses: [
      onLine(-STEP, [-STEP / 2, 0, 0], [-1.5 * STEP, 0, 0]),
      onLine(-STEP / 2, [-STEP / 2, 0, 0], [-STEP / 2, 0.07, 0.1]),
      onLine(0, [-STEP / 2, 0, 0], [STEP / 2, 0, 0]),
      onLine(STEP / 2, [STEP / 2, 0.07, -0.1], [STEP / 2, 0, 0]),
      onLine(STEP, [1.5 * STEP, 0, 0], [STEP / 2, 0, 0]),
    ],
    feel: [{ joint: 'ankleR', plus: [0, 0.04, 0.03], r: 0.09 }],
    arrows: [
      {
        way: [
          [-0.35, 0, 0.32],
          [0.55, 0, 0.32],
        ],
      },
    ],
    frame: { at: [0, 0.84], wide: 2.4 },
  },

  'belly-breathing': {
    who: 'him',
    moves: 'back',
    pace: 9000,
    things: [MAT],
    view: { turn: 8, down: 8 },
    // Only the belly and the hand on it move.
    poses: [breathing(0), breathing(1)],
    feel: [{ joint: 'waist', plus: [0.02, 0.06, 0.06], r: 0.1 }],
    arrows: [
      {
        way: [
          [-0.1, 0.38, 0],
          [-0.1, 0.56, 0],
        ],
        both: true,
      },
    ],
    frame: { at: [-0.05, 0.3], wide: 1.5 },
  },
};
