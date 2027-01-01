import type { V } from '../math.ts';
import type { Arm, Leg, Pose } from '../pose.ts';
import type { Scene } from '../scene.ts';
import type { Thing } from '../things.ts';
import { KNEES_BENT, MAT, stand } from './basics.ts';
import { arms, FLAT, THUMB_ASIDE, way } from './lower-back.ts';

/** A chair beside somebody who looks to the viewer. The right hand is lightly on its back. */
const BESIDE_CHAIR: Thing = { chair: [-0.7, 0, 0], turned: -90 };
const ON_CHAIR: Arm = {
  hand: [-0.47, 0.9, 0.02],
  elbow: [-0.6, -0.3, -1],
  along: [-0.75, -0.1, 0.65],
  thumb: [0.65, 0, 0.75],
  fist: 0.3,
};
/** The other arm, which swings a little to the front or to the back. */
const swinging = (ahead: number): Arm => ({
  hand: [0.27, 0.79 + Math.abs(ahead) * 0.12, 0.02 + ahead],
  elbow: [0.3, 0, -1],
  thumb: [0, 0, 1],
});
/** A foot in the air: how high, and how far in front. */
const lifted = (x: number, height: number, ahead: number): Leg => ({
  ankle: [x, 0.066 + height, ahead],
  knee: [0, 0, 1],
  foot: height ? -12 : 0,
});

const wall = (x: number, z: number): Thing => ({
  box: [x, 0, z],
  size: [2.3, 2, 0.05],
  of: 'wall',
  near: -2,
});
/** From one heel to the next one, when the feet touch each other. */
const STEP = 0.292;
/** Looking to the right along a wall, the far hand on it. L and R: where the feet are. */
const along = (hips: V, L: V, R: V): Pose => ({
  hips,
  face: 90,
  legL: { stand: L, out: 0 },
  legR: { stand: R, out: 0 },
  armL: {
    hand: [hips[0] + 0.05, 1.03, -0.46],
    elbow: [-0.7, -1, -0.1],
    along: [0.6, 1, 0],
    thumb: [-1, 0.6, 0],
    ...FLAT,
  },
  armR: { raise: 14, to: 80, bend: 14 },
});

/** Steps to the side: the middle of the body and both feet, and which one is in the air. */
const sideways = (x: number, L: number, R: number, air?: 'L' | 'R'): Pose => ({
  hips: [x, L - R > 0.2 ? 0.89 : 0.912, 0],
  ...arms(() => ({ raise: 14, to: 80, bend: 12 })),
  legL: { stand: [L, air === 'L' ? 0.06 : 0, 0] },
  legR: { stand: [R, air === 'R' ? 0.06 : 0, 0] },
});

/** On the back, the far hand on the belly and the near one on the chest. */
const breathing = (belly: 0 | 1): Pose => ({
  ...KNEES_BENT,
  belly,
  armL: {
    hand: [-0.088, 0.232 + 0.036 * belly, -0.13],
    elbow: [0.1, -1, -1],
    along: [0.02, 0.03, 1],
    thumb: [-1, 0, 0],
    fist: 0.05,
  },
  armR: {
    hand: [-0.27, 0.238, 0.14],
    elbow: [0, -1, 1],
    along: [0.05, 0.1, -1],
    thumb: [-1, 0, 0],
    fist: 0.02,
    ...THUMB_ASIDE,
  },
});

export const scenes: Record<string, Scene> = {
  'stand-on-one-leg': {
    things: [BESIDE_CHAIR],
    // From this side the lifted foot is beside the standing leg and not in front of it.
    view: { turn: -24, down: 10 },
    poses: [
      { ...stand(0), armR: ON_CHAIR, armL: swinging(0), legL: lifted(0.09, 0, 0) },
      {
        ...stand(0),
        hips: [-0.045, 0.914, 0],
        armR: ON_CHAIR,
        armL: swinging(0),
        legL: lifted(0.1, 0.17, 0.26),
      },
    ],
    feel: [
      { joint: 'ankleR', plus: [0, 0.03, 0.03], r: 0.09 },
      { joint: 'hipR', plus: [-0.04, 0, 0.03], r: 0.11 },
    ],
    arrows: [way([0.24, 0.03, 0.26], [0.24, 0.24, 0.26])],
    frame: { at: [-0.18, 0.78], wide: 2.5 },
  },

  'tandem-stand': {
    who: 'him',
    things: [wall(-0.2, -0.52)],
    view: { turn: 24, down: 13 },
    // The far foot stays. The near one goes in front of it, so the body comes over the line.
    poses: [
      along([-0.146, 0.912, 0.09], [-0.146, 0, 0], [-0.146, 0, 0.18]),
      along([-0.07, 0.905, 0.045], [-0.146, 0, 0], [0.02, 0.06, 0.12]),
      along([0, 0.898, 0], [-0.146, 0, 0], [0.146, 0, 0]),
    ],
    feel: [
      { joint: 'ankleR', plus: [0, 0.04, 0.03], r: 0.08 },
      { joint: 'ankleL', plus: [0, 0.04, 0.03], r: 0.08 },
    ],
    arrows: [way([-0.12, 0, 0.26], [0.3, 0, 0.26])],
    frame: { at: [0, 0.77], wide: 2.5 },
  },

  'march-on-the-spot': {
    moves: 'back',
    pace: 3200,
    things: [BESIDE_CHAIR],
    view: { turn: -30, down: 9 },
    // The other knee would only be a shadow behind this one.
    trace: false,
    poses: [
      {
        ...stand(0),
        hips: [0.03, 0.914, 0],
        armR: ON_CHAIR,
        armL: swinging(0.2),
        legL: lifted(0.09, 0, 0),
        legR: lifted(-0.09, 0.36, 0.36),
      },
      {
        ...stand(0),
        armR: ON_CHAIR,
        armL: swinging(0),
        legL: lifted(0.09, 0, 0),
        legR: lifted(-0.09, 0, 0),
      },
      {
        ...stand(0),
        hips: [-0.03, 0.914, 0],
        armR: ON_CHAIR,
        armL: swinging(-0.16),
        legL: lifted(0.09, 0.36, 0.36),
        legR: lifted(-0.09, 0, 0),
      },
    ],
    feel: [
      { joint: 'hipL', plus: [0, 0.02, 0.08], r: 0.1 },
      { joint: 'hipR', plus: [0, 0.02, 0.08], r: 0.1 },
    ],
    arrows: [{ ...way([0.3, 0.45, 0.36], [0.3, 0.85, 0.36]), both: true }],
    frame: { at: [-0.2, 0.78], wide: 2.5 },
  },

  'side-steps': {
    who: 'him',
    moves: 'back',
    pace: 5000,
    things: [wall(0, -0.42)],
    view: { turn: 8, down: 12 },
    // One foot goes to the side, the other one comes next to it.
    poses: [
      sideways(-0.24, -0.18, -0.3),
      sideways(-0.16, 0.06, -0.3, 'L'),
      sideways(0, 0.3, -0.3),
      sideways(0.16, 0.3, -0.06, 'R'),
      sideways(0.24, 0.3, 0.18),
    ],
    feel: [
      { joint: 'hipL', plus: [0.04, -0.03, 0.03], r: 0.09 },
      { joint: 'hipR', plus: [-0.04, -0.03, 0.03], r: 0.09 },
    ],
    arrows: [{ ...way([-0.3, 0, 0.29], [0.3, 0, 0.29]), both: true }],
    frame: { at: [0, 0.77], wide: 2.5 },
  },

  'heel-to-toe-walk': {
    moves: 'round',
    pace: 4400,
    // The wall and the line go on to both sides, so she walks on and on in the middle.
    things: [
      { box: [0, 0, -0.52], size: [4, 2, 0.05], of: 'wall', near: -2 },
      { box: [0, 0, 0], size: [4, 0.004, 0.05], of: 'cloth', near: -1.5 },
    ],
    view: { turn: 24, down: 13 },
    // The foot on the floor goes back with the floor. The other one passes it in the air.
    poses: [
      along([0, 0.898, 0], [STEP / 2, 0, 0], [-STEP / 2, 0, 0]),
      along([0, 0.908, 0], [0, 0, 0], [0, 0.06, 0.11]),
      along([0, 0.898, 0], [-STEP / 2, 0, 0], [STEP / 2, 0, 0]),
      along([0, 0.908, 0], [0, 0.06, -0.11], [0, 0, 0]),
    ],
    feel: [
      { joint: 'ankleL', plus: [0, 0.04, 0.03], r: 0.08 },
      { joint: 'ankleR', plus: [0, 0.04, 0.03], r: 0.08 },
    ],
    arrows: [way([-0.3, 0, 0.25], [0.45, 0, 0.25])],
    frame: { at: [0, 0.77], wide: 2.5 },
  },

  'belly-breathing': {
    who: 'him',
    moves: 'back',
    pace: 9000,
    things: [MAT],
    view: { turn: 5, down: 5 },
    // Only the belly and the hand on it move.
    poses: [breathing(0), breathing(1)],
    feel: [{ joint: 'waist', plus: [0.03, 0.04, 0.07], r: 0.1 }],
    arrows: [{ ...way([-0.1, 0.36, 0], [-0.1, 0.54, 0]), both: true }],
    frame: { at: [-0.03, 0.3], wide: 1.45 },
  },
};
