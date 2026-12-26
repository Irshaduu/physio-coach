import { type Arm, between, type Leg, type Pose } from '../pose.ts';
import type { Scene } from '../scene.ts';
import type { Thing } from '../things.ts';
import {
  bentLeg,
  KNEES_BENT,
  LYING,
  MAT,
  MAT_TOP,
  ON_BACK,
  ON_FOURS,
  ON_FRONT,
  stand,
} from './basics.ts';

const ON_MAT = MAT_TOP + 0.03;
/** A hand that lies flat: its fingers are straight. */
const FLAT = { fist: -0.05 };

/** The same on both sides. `out` is 1 for the left limb and -1 for the right one. */
const arms = (arm: (out: 1 | -1) => Arm) => ({ armL: arm(1), armR: arm(-1) });
const legs = (leg: (out: 1 | -1) => Leg) => ({ legL: leg(1), legR: leg(-1) });

/** On the back with bent knees, the hands on the lower ribs so that the back can be seen. */
const HANDS_UP: Pose = {
  ...KNEES_BENT,
  ...arms((out) => ({
    hand: [-0.21, 0.225, -out * 0.22],
    elbow: [-0.2, -1, -out],
    thumb: [-1, 0, 0],
    along: [0.2, 0.3, out],
    fist: 0.05,
  })),
};

/** A leg with its foot on the mat (as `bentLeg`), but as angles, so that it moves in a bow. */
const BENT: Leg = { raise: 54, bend: 123, foot: -21 };
const LIFTED: Leg = { raise: 100, bend: 126, foot: -12 };
const PULLED: Leg = { raise: 130, bend: 134, foot: -10 };
/** The arms on the way to the knees: beside the body, up on both sides, and hands on the shin. */
const BESIDE = arms((out) => ({
  hand: [0.05, ON_MAT + 0.005, -out * 0.26],
  elbow: [0, -0.2, -out],
  thumb: [0.2, 1, 0],
  along: [0.92, -0.03, out * 0.38],
  fist: 0.12,
}));
const REACHING = arms((out) => ({
  hand: [-0.15, 0.48, -out * 0.3],
  elbow: [0.1, -0.3, -out],
  thumb: [-1, 0, 0],
  along: [0.1, 1, out * 0.2],
  fist: 0.1,
}));
const HOLDING = arms((out) => ({
  hand: [-0.17, 0.51, -out * 0.13],
  elbow: [0.2, -0.3, -out],
  thumb: [-1, 0.3, 0],
  along: [0.35, 0.2, out],
  fist: 0.35,
}));

/** On the back, the head away from the viewer. The knees roll to its left (1) or right (-1) side. */
function rolled(side: 1 | 0 | -1): Pose {
  const pose: Pose = {
    pin: { joint: 'neck', to: [0, 0.13, -0.39] },
    tip: side ? -98 : -90,
    spin: side * 55,
    back: [0, 0, -side * 55],
    neck: [side ? 8 : 0],
    head: [16],
    ...arms((out) => ({
      hand: [out * 0.66, 0.045, -0.33],
      elbow: [0, -1, 0.4],
      thumb: [0, 0.3, -1],
      along: [out, -0.05, 0.1],
      ...FLAT,
    })),
  };
  if (!side) {
    const flat = (out: number): Leg => ({
      ankle: [out * 0.055, 0.097, 0.42],
      knee: [0, 1, 0],
      foot: -21,
    });
    return { ...pose, ...legs(flat) };
  }
  // The feet roll on their edges, the upper knee lies on the lower one.
  const low: Leg = { ankle: [side * 0.03, 0.075, 0.41], knee: [side, 0.22, 0], foot: -20 };
  const high: Leg = { ankle: [side * -0.03, 0.13, 0.43], knee: [side, 0.42, 0], foot: -20 };
  return side > 0 ? { ...pose, legL: low, legR: high } : { ...pose, legL: high, legR: low };
}

const SHORT_MAT: Thing = { box: [-0.3, 0, 0], size: [1.6, MAT_TOP, 0.64], of: 'mat', near: -2 };
/** On hands and knees, the fingers flat on the mat. */
const FOURS: Pose = {
  ...ON_FOURS,
  armL: { ...ON_FOURS.armL, along: [1, -0.13, 0], ...FLAT } as Arm,
  armR: { ...ON_FOURS.armR, along: [1, -0.13, 0], ...FLAT } as Arm,
};
/** The bottom on the heels, the arms long on the mat. */
const CHILD: Pose = {
  ...FOURS,
  hips: [-0.718, 0.243, 0],
  tip: 62.5,
  back: [29.5],
  chest: [20],
  neck: [-7],
  head: [-4],
  ...arms((out) => ({
    hand: [0.12, ON_MAT, -out * 0.165],
    elbow: [-0.3, 0.6, -out],
    along: [1, -0.13, 0],
    thumb: [0, 0, out],
    ...FLAT,
  })),
  ...legs((out) => ({
    ankle: [-0.748, MAT_TOP + 0.04, -out * 0.1],
    knee: [1, 0.5, 0],
    foot: -76,
  })),
};

/** On the front with the hands beside the shoulders. L is the near side. */
const HANDS_BESIDE: Pose = {
  ...ON_FRONT,
  hips: [-0.05, MAT_TOP + 0.1, 0],
  neck: [-6],
  ...arms((out) => ({
    hand: [-0.4, ON_MAT, out * 0.24],
    elbow: [1, 0.6, out * 0.5],
    along: [-1, -0.13, 0],
    thumb: [0, 0, -out],
    ...FLAT,
  })),
};

/** On the right forearm and the right knee, which stay where they are. `up`: the hips are lifted. */
const leaning = (up: boolean): Pose => ({
  hips: up ? [0.122, 0.345, 0] : [0.107, 0.204, 0],
  roll: up ? -66.4 : -54.5,
  back: [0, up ? 0 : 7],
  chest: [0, up ? 0 : 5],
  armR: {
    hand: [-0.273, ON_MAT, 0.24],
    elbow: [0, -1, -0.2],
    along: [0, -0.1, 1],
    thumb: [-1, 0, 0],
    ...FLAT,
  },
  armL: {
    hand: { joint: 'hipL', plus: [up ? -0.03 : 0, 0.13, 0.03] },
    elbow: [-0.6, 1, -0.3],
    along: [0.9, up ? -0.4 : -0.64, 0.1],
    thumb: [0, 0, 1],
    ...FLAT,
  },
  legR: { ankle: [0.5, MAT_TOP + 0.037, -0.4], knee: [1, up ? -0.39 : -0.03, 1], foot: -70 },
  legL: { ankle: [0.53, MAT_TOP + 0.12, -0.39], knee: [1, up ? -0.5 : -0.1, 1], foot: -70 },
});

/** On the forearms and the toes, the head to the left. L is the near side. */
const ON_FOREARMS: Pose = {
  face: -90,
  ...arms((out) => ({
    hand: [-0.6, ON_MAT, out * 0.14],
    elbow: [0.4, -1, out * 0.1],
    along: [-1, -0.13, 0],
    thumb: [0, 0, -out],
    ...FLAT,
  })),
  ...legs((out) => ({ ankle: [0.843, 0.191, out * 0.085], knee: [0, -1, 0], foot: 0, toes: 75 })),
};

/** Hands on the lower back, the fingers down. */
const HANDS_ON_BACK = arms((out) => ({
  hand: { joint: 'waist', plus: [-0.11, 0, -out * 0.085] },
  elbow: [-1, 0, -out * 0.8],
  along: [-0.05, -1, out * 0.15],
  thumb: [0, 0, -out],
  ...FLAT,
}));

export const scenes: Record<string, Scene> = {
  'pelvic-tilt': {
    things: [MAT],
    view: { turn: 2, down: 2 },
    // The gap under the lower back closes: the hips roll back.
    poses: [
      { ...HANDS_UP, hips: [0, 0.142, 0], tip: -63.6, back: [-38], chest: [11.8], belly: 0.35 },
      { ...HANDS_UP, hips: [0, 0.126, 0], tip: -112.6, back: [30.4], chest: [-7.8], belly: 0 },
    ],
    feel: [{ joint: 'waist', plus: [0.03, 0.05, 0.06], r: 0.1 }],
    arrows: [
      {
        way: [
          { joint: 'waist', plus: [0.02, 0.36, 0.06] },
          { joint: 'waist', plus: [0.02, 0.14, 0.06] },
        ],
      },
    ],
    frame: { at: [-0.06, 0.3], wide: 1.5 },
  },

  'knee-to-chest': {
    who: 'him',
    things: [MAT],
    view: { turn: 12, down: 14 },
    poses: [
      { ...ON_BACK, ...BESIDE, legL: bentLeg('L'), legR: BENT },
      { ...ON_BACK, ...REACHING, legL: bentLeg('L'), legR: LIFTED },
      {
        ...ON_BACK,
        // Both hands are on the near shin.
        armL: { ...HOLDING.armL, hand: [-0.17, 0.51, 0.03] } as Arm,
        armR: { ...HOLDING.armR, hand: [-0.17, 0.51, 0.15] } as Arm,
        legL: bentLeg('L'),
        legR: PULLED,
      },
    ],
    feel: [{ joint: 'hipR', plus: [0.03, -0.03, 0.06], r: 0.13 }],
    arrows: [{ joint: 'kneeR', beside: [0, 0.14], from: 0.2 }],
    frame: LYING,
  },

  'knees-to-chest': {
    things: [MAT],
    view: { turn: 12, down: 14 },
    // One leg after the other, then the hands pull both.
    poses: [
      { ...ON_BACK, ...BESIDE, legL: BENT, legR: BENT },
      { ...ON_BACK, ...BESIDE, legL: BENT, legR: LIFTED },
      { ...ON_BACK, ...REACHING, legL: LIFTED, legR: LIFTED },
      { ...ON_BACK, ...HOLDING, legL: PULLED, legR: PULLED },
    ],
    feel: [{ joint: 'waist', plus: [0.05, -0.04, 0.07], r: 0.12 }],
    arrows: [{ joint: 'kneeR', beside: [0, 0.14], from: 0.2 }],
    frame: LYING,
  },

  'knee-rolls': {
    who: 'him',
    moves: 'back',
    pace: 7000,
    things: [{ box: [0, 0, -0.04], size: [0.75, MAT_TOP, 1.6], of: 'mat', near: -2 }],
    view: { turn: 10, down: 52 },
    poses: [rolled(1), rolled(0), rolled(-1)],
    feel: [{ joint: 'waist', plus: [0.08, 0.04, 0.02], r: 0.11 }],
    arrows: [
      {
        way: [
          [0.42, 0.05, 0.62],
          [0, 0.05, 0.86],
          [-0.42, 0.05, 0.62],
        ],
        both: true,
      },
    ],
    frame: { at: [0, 0.08], wide: 2.05 },
  },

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

  'bird-dog': {
    who: 'him',
    things: [SHORT_MAT],
    view: { turn: 14, down: 9 },
    poses: [
      FOURS,
      {
        ...FOURS,
        neck: [-6],
        armL: {
          hand: [0.55, 0.585, -0.17],
          elbow: [-1, 0, -0.3],
          along: [1, 0, 0],
          thumb: [0, 1, 0.4],
          ...FLAT,
        },
        legR: { ankle: [-1.164, 0.5, 0.086], knee: [0, -1, 0], foot: -25 },
      },
    ],
    feel: [
      { joint: 'waist', plus: [0, 0.02, 0.06], r: 0.12 },
      { joint: 'hipR', plus: [-0.04, 0.03, 0.04], r: 0.11 },
    ],
    arrows: [
      { joint: 'wristL', beside: [0.14, -0.06], from: 0.2, to: 0.85 },
      { joint: 'ankleR', beside: [-0.12, -0.08], from: 0.2, to: 0.85 },
    ],
    frame: { at: [-0.26, 0.36], wide: 2.16 },
  },

  'press-up-back': {
    things: [MAT],
    view: { turn: -14, down: 10 },
    // The hips and the hands stay on the floor.
    poses: [HANDS_BESIDE, { ...HANDS_BESIDE, back: [-41], chest: [-22], neck: [-3], head: [-2] }],
    feel: [{ joint: 'waist', plus: [0.03, 0.05, 0.06], r: 0.11 }],
    arrows: [{ joint: 'head', beside: [-0.24, 0] }],
    frame: { at: [0.06, 0.34], wide: 2.12 },
  },

  'child-pose': {
    who: 'him',
    things: [SHORT_MAT],
    view: { turn: 14, down: 12 },
    poses: [
      FOURS,
      // The hips go down in a bow, because they turn around the knees.
      { ...between(FOURS, CHILD, 1 / 3), hips: [-0.488, 0.48, 0] },
      { ...between(FOURS, CHILD, 2 / 3), hips: [-0.628, 0.385, 0] },
      CHILD,
    ],
    feel: [
      { joint: 'waist', plus: [0, 0.05, 0.05], r: 0.12 },
      { joint: 'shoulderR', plus: [-0.03, 0, 0.03], r: 0.1 },
    ],
    arrows: [
      {
        way: [
          [-0.42, 0.74, 0],
          [-0.72, 0.7, 0],
          [-0.86, 0.42, 0],
        ],
      },
    ],
    frame: { at: [-0.3, 0.36], wide: 1.75 },
  },

  'dead-bug': {
    things: [MAT],
    view: { turn: 12, down: 12 },
    poses: [
      {
        ...ON_BACK,
        ...arms(() => ({ raise: 90, to: 4, ...FLAT })),
        ...legs(() => ({ raise: 90, bend: 90 })),
      },
      {
        ...ON_BACK,
        armL: { raise: 168, to: 4, ...FLAT },
        armR: { raise: 90, to: 4, ...FLAT },
        legL: { raise: 90, bend: 90 },
        legR: { raise: 11, bend: 4, foot: -10 },
      },
    ],
    feel: [{ joint: 'waist', plus: [0.02, 0.06, 0.05], r: 0.11 }],
    arrows: [
      { joint: 'palmL', beside: [-0.1, 0.06], from: 0.1, to: 0.8 },
      { joint: 'toeR', beside: [0.1, 0.02], from: 0.2, to: 0.9 },
    ],
    frame: { at: [-0.03, 0.42], wide: 2.25 },
  },

  'side-plank': {
    who: 'him',
    things: [{ box: [0.02, 0, -0.1], size: [1.6, MAT_TOP, 0.9], of: 'mat', near: -2 }],
    view: { turn: 14, down: 16 },
    poses: [leaning(false), leaning(true)],
    feel: [{ joint: 'waist', plus: [0.02, -0.05, 0.08], r: 0.11 }],
    arrows: [
      {
        way: [
          [0.14, 0.03, 0.2],
          [0.14, 0.2, 0.2],
        ],
      },
    ],
    frame: { at: [0, 0.33], wide: 1.85 },
  },

  plank: {
    things: [MAT],
    view: { turn: -12, down: 9 },
    // Elbows and toes stay where they are.
    poses: [
      { ...ON_FOREARMS, hips: [0, 0.13, 0], tip: 88.8, back: [-34], chest: [-16], neck: [16] },
      { ...ON_FOREARMS, hips: [0, 0.299, 0], tip: 82.7, back: [0], chest: [0], neck: [-6] },
    ],
    feel: [
      { joint: 'waist', plus: [0, -0.02, 0.06], r: 0.12 },
      { joint: 'shoulderL', plus: [0, 0, 0.03], r: 0.09 },
    ],
    arrows: [
      {
        way: [
          [0.1, 0.03, 0.1],
          [0.1, 0.19, 0.1],
        ],
      },
    ],
    frame: { at: [0.08, 0.33], wide: 2.12 },
  },

  'standing-back-bend': {
    who: 'him',
    view: { turn: 22, down: 8 },
    poses: [
      { ...stand(90), ...HANDS_ON_BACK },
      {
        ...stand(90),
        hips: [0.07, 0.912, 0],
        tip: -4,
        back: [-24],
        chest: [-12],
        neck: [-2],
        head: [-2],
        ...HANDS_ON_BACK,
      },
    ],
    feel: [{ joint: 'waist', plus: [-0.05, 0, 0.05], r: 0.1 }],
    arrows: [{ joint: 'head', beside: [-0.03, 0.22] }],
    frame: { at: [0, 0.84], wide: 2.4 },
  },
};
