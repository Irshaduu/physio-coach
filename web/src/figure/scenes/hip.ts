import type { V } from '../math.ts';
import type { Pose } from '../pose.ts';
import type { Scene } from '../scene.ts';
import type { Thing } from '../things.ts';
import { CHAIR, LYING, MAT, MAT_TOP, ON_BACK, ON_FRONT, ON_SIDE, SEAT, stand } from './basics.ts';

type Reach = { hand: V; elbow: V; thumb: V; along?: V; fist?: number };
const mirrored = ([x, y, z]: V): V => [x, y, -z];
/** Both arms alike, for somebody who looks to the right: the far one is the near one in a mirror. */
export const arms = (near: Reach): Pose => ({
  armL: {
    ...near,
    hand: mirrored(near.hand),
    elbow: mirrored(near.elbow),
    thumb: mirrored(near.thumb),
    along: near.along && mirrored(near.along),
  },
  armR: near,
});

/** A chair in front of somebody who looks to the right, and both hands on its back. */
export const CHAIR_AHEAD: Thing = { chair: [0.545, 0, 0], turned: 90 };
export const HOLDING: Pose = {
  ...stand(90),
  ...arms({
    hand: [0.27, 0.89, 0.13],
    elbow: [-1, -0.6, 0.5],
    along: [1, -0.1, 0],
    thumb: [0, 0, -1],
    fist: 0.8,
  }),
};
export const WITH_CHAIR: Scene['frame'] = { at: [0.16, 0.785], wide: 2.6 };

/** Upright on a chair, looking to the right, the hands on the sides of the seat. */
export const seated = (x: number): Pose => ({
  hips: [x, SEAT + 0.105, 0],
  face: 90,
  ...arms({
    hand: [x + 0.01, SEAT + 0.05, 0.23],
    elbow: [-1, 0, 0.3],
    along: [0.3, -1, 0],
    thumb: [1, 0, 0],
  }),
});
/** Each foot so high above the floor. */
const marching = (L: number, R: number): Pose => ({
  ...seated(0),
  legL: { stand: [0.39 - L * 0.1, L, -0.1] },
  legR: { stand: [0.39 - R * 0.1, R, 0.1] },
});

/** On the back, legs straight, hands on the belly. */
export const RELAXED: Pose = {
  ...ON_BACK,
  ...arms({
    hand: [-0.04, 0.24, 0.05],
    elbow: [0.2, -0.4, 1],
    along: [0.6, 0, -1],
    thumb: [-1, 0.2, -0.2],
  }),
  legL: { ankle: [0.845, 0.11, -0.09], knee: [0, 1, 0] },
  legR: { ankle: [0.845, 0.11, 0.09], knee: [0, 1, 0] },
};

/** Both hands on their way to the back of the far thigh. They turn in to each other. */
const reaching = (L: V, R: V, inwards: number): Pose => ({
  armL: { hand: L, elbow: [0, -0.2, -1], along: [1, 0.3, inwards], thumb: [0.2, 1, 0] },
  armR: { hand: R, elbow: [0, -0.2, 1], along: [1, 0.3, -inwards], thumb: [0.2, 1, 0] },
});

/** On the right side, the head on the lower arm, the upper hand on the mat in front of the chest. */
const ON_ARM: Pose = {
  ...ON_SIDE,
  hips: [0, MAT_TOP + 0.16, -0.1],
  back: [0, 6],
  neck: [0, 2],
  armR: { raise: 165, bend: 120 },
  armL: {
    hand: [-0.17, MAT_TOP + 0.03, 0.17],
    elbow: [0.2, 1, 0.5],
    along: [-0.5, 0, 1],
    thumb: [-1, 0, -0.5],
  },
};
/** The lower leg bent, on the mat. */
const SHELL: Pose = { ...ON_ARM, legR: { ankle: [0.42, 0.075, -0.09], knee: [0.2, -0.05, 1] } };
const UPPER_LEG: Pose = { ...ON_ARM, legR: { ankle: [0.4, 0.075, -0.11], knee: [0.3, -0.05, 1] } };

/** On the near knee, the hips so far in front of it, both hands on the other knee. */
const kneeling = (ahead: number): Pose => ({
  hips: [ahead - 0.1, 0.55 - ahead * ahead * 1.1, 0],
  face: 90,
  legL: { stand: [0.37, 0, -0.1] },
  legR: { ankle: [-0.48, 0.07, 0.1], knee: [0.6, -1, 0], foot: -75 },
  armL: {
    hand: { joint: 'kneeL', plus: [-0.14, 0.085, -0.02] },
    elbow: [-1, -0.4, -0.5],
    thumb: [0, 0, 1],
  },
  armR: {
    hand: { joint: 'kneeL', plus: [-0.14, 0.085, 0.05] },
    elbow: [-1, -0.4, 0.5],
    thumb: [0, 0, -1],
  },
});

/** On the floor, the soles together, a hand on each foot, the knees so high. */
const soles = (high: number): Pose => ({
  hips: [0, MAT_TOP + 0.1, 0],
  face: 90,
  legL: { ankle: [0.36, MAT_TOP + 0.05, -0.064], knee: [0.3, high, -1], foot: -20 },
  legR: { ankle: [0.36, MAT_TOP + 0.05, 0.064], knee: [0.3, high, 1], foot: -20 },
  ...arms({
    hand: [0.37, MAT_TOP + 0.15, 0.14],
    elbow: [0, 0, 1],
    along: [0.2, -1, -0.15],
    thumb: [1, 0.2, 0],
    fist: 0.5,
  }),
});

export const scenes: Record<string, Scene> = {
  clamshell: {
    things: [MAT],
    view: { turn: 20, down: 20 },
    poses: [
      { ...SHELL, legL: { ankle: [0.42, 0.155, -0.07], knee: [0.2, 0, 1] } },
      { ...SHELL, legL: { ankle: [0.42, 0.155, -0.07], knee: [0.2, 1.3, 1] } },
    ],
    feel: [{ joint: 'hipL', plus: [-0.02, 0.04, -0.02], r: 0.12 }],
    arrows: [{ joint: 'kneeL', beside: [0.09, 0.3] }],
    frame: LYING,
  },
  'side-lying-leg-raise': {
    who: 'him',
    things: [MAT],
    view: { turn: 14, down: 16 },
    poses: [
      { ...UPPER_LEG, legL: { raise: -13, to: 90 } },
      { ...UPPER_LEG, legL: { raise: 20, to: 90 } },
    ],
    feel: [{ joint: 'hipL', plus: [0, 0.03, 0.02], r: 0.12 }],
    arrows: [{ joint: 'heelL', beside: [0.1, 0] }],
    frame: LYING,
  },
  'standing-side-leg': {
    things: [CHAIR_AHEAD],
    view: { turn: 50, down: 10 },
    poses: [
      { ...HOLDING, legR: { raise: 0, to: 90 } },
      { ...HOLDING, legR: { raise: 25, to: 90 } },
    ],
    feel: [{ joint: 'hipR', plus: [0.03, 0, 0.03], r: 0.12 }],
    arrows: [{ joint: 'heelR', beside: [-0.05, -0.08] }],
    frame: WITH_CHAIR,
  },
  'standing-back-leg': {
    who: 'him',
    things: [CHAIR_AHEAD],
    view: { turn: 14, down: 10 },
    poses: [
      { ...HOLDING, legR: { raise: 0, to: 180 } },
      { ...HOLDING, legR: { raise: 20, to: 180, foot: 8 } },
    ],
    feel: [{ joint: 'hipR', plus: [-0.05, -0.01, 0.06], r: 0.12 }],
    arrows: [{ joint: 'heelR', beside: [-0.05, -0.08] }],
    frame: WITH_CHAIR,
  },
  'hip-flexor-stretch': {
    things: [{ box: [-0.1, 0, 0.1], size: [0.34, 0.05, 0.28], of: 'cloth', near: -0.3 }],
    view: { turn: 16, down: 12 },
    poses: [kneeling(0), kneeling(0.17)],
    feel: [{ joint: 'hipR', plus: [0.06, -0.02, 0.05], r: 0.11 }],
    arrows: [
      {
        way: [
          { joint: 'hips', plus: [-0.5, 0, 0] },
          { joint: 'hips', plus: [-0.16, 0, 0] },
        ],
      },
    ],
    frame: { at: [0, 0.62], wide: 2 },
  },
  'figure-four': {
    who: 'him',
    things: [MAT],
    view: { turn: 44, down: 22 },
    poses: [
      {
        ...ON_BACK,
        legL: { raise: 54, bend: 123, foot: -21 },
        legR: { ankle: { joint: 'kneeL', plus: [-0.12, -0.02, -0.02] }, knee: [0.4, -0.5, 1] },
        ...reaching([0.05, MAT_TOP + 0.035, -0.26], [0.05, MAT_TOP + 0.035, 0.26], 0.4),
      },
      // The near hand goes over the belly to the other leg, not through its own.
      {
        ...ON_BACK,
        legL: { raise: 82, bend: 121, foot: -12 },
        legR: { ankle: { joint: 'kneeL', plus: [-0.09, -0.08, -0.02] }, knee: [0.4, -0.5, 1] },
        ...reaching([-0.02, 0.27, -0.29], [-0.1, 0.34, 0.08], 0.8),
      },
      {
        ...ON_BACK,
        legL: { raise: 106, bend: 118 },
        legR: { ankle: { joint: 'kneeL', plus: [-0.055, -0.12, -0.02] }, knee: [0.4, -0.5, 1] },
        ...reaching([0, 0.33, -0.19], [0, 0.33, 0.02], 2),
      },
    ],
    feel: [{ joint: 'hipR', plus: [0, -0.03, 0.06], r: 0.12 }],
    arrows: [{ joint: 'kneeL', beside: [0, 0.12] }],
    frame: { at: [-0.01, 0.3], wide: 1.6 },
  },
  'buttock-squeeze': {
    things: [MAT],
    view: { turn: 16, down: 26 },
    poses: [
      RELAXED,
      // Hard muscles lift the hips by a finger. The shoulders and the heels stay.
      {
        ...RELAXED,
        hips: undefined,
        pin: { joint: 'neck', to: [-0.39, MAT_TOP + 0.1, 0] },
        tip: -93,
        neck: [3],
      },
    ],
    feel: [{ joint: 'hipR', plus: [-0.02, -0.04, 0.08], r: 0.13 }],
    arrows: [
      {
        way: [
          { joint: 'hipR', plus: [-0.02, -0.08, 0.42] },
          { joint: 'hipR', plus: [-0.02, -0.08, 0.13] },
        ],
      },
      {
        way: [
          { joint: 'hipL', plus: [-0.02, -0.08, -0.5] },
          { joint: 'hipL', plus: [-0.02, -0.08, -0.22] },
        ],
      },
    ],
    frame: LYING,
  },
  butterfly: {
    who: 'him',
    things: [{ box: [0.12, 0, 0], size: [0.9, MAT_TOP, 1.3], of: 'mat', near: -2 }],
    view: { turn: 90, down: 22 },
    poses: [soles(1.2), soles(0.4)],
    feel: [
      { joint: 'hipL', to: 'kneeL', part: 0.5, r: 0.1 },
      { joint: 'hipR', to: 'kneeR', part: 0.5, r: 0.1 },
    ],
    arrows: [
      { joint: 'kneeL', beside: [0.12, 0] },
      { joint: 'kneeR', beside: [-0.12, 0] },
    ],
    frame: { at: [0, 0.35], wide: 1.6 },
  },
  'seated-march': {
    things: [CHAIR],
    view: { turn: 36, down: 10 },
    moves: 'back',
    pace: 4000,
    poses: [marching(0.18, 0), marching(0, 0), marching(0, 0.18)],
    feel: [{ joint: 'hipR', to: 'kneeR', part: 0.25, plus: [0, 0.05, 0.03], r: 0.12 }],
    arrows: [
      {
        way: [
          { joint: 'kneeR', plus: [0.27, -0.18, 0] },
          { joint: 'kneeR', plus: [0.27, 0.1, 0] },
        ],
        both: true,
      },
    ],
    frame: { at: [0.14, 0.67], wide: 2.1 },
  },
  'prone-leg-raise': {
    who: 'him',
    things: [{ box: [0.08, 0, 0], size: [2.16, MAT_TOP, 0.64], of: 'mat', near: -2 }],
    view: { turn: 12, down: 14 },
    poses: [
      { ...ON_FRONT, legL: { raise: 0, to: 180, foot: -75 } },
      { ...ON_FRONT, legL: { raise: 14, to: 180, foot: -70 } },
    ],
    feel: [{ joint: 'hipL', plus: [0.02, 0.05, 0.05], r: 0.13 }],
    arrows: [{ joint: 'toeL', beside: [0.08, 0] }],
    frame: { at: [0.08, 0.34], wide: 2.3 },
  },
};
