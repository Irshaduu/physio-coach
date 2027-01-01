import type { V } from '../math.ts';
import type { Arm, Place, Pose } from '../pose.ts';
import type { Arrow, Scene } from '../scene.ts';
import type { Thing } from '../things.ts';
import { bentLeg, CHAIR, feet, LYING, MAT, MAT_TOP, ON_BACK, SEAT } from './basics.ts';
import { arms, CHAIR_AHEAD, HOLDING, RELAXED, seated, WITH_CHAIR } from './hip.ts';

const BESIDE_BENT: Pose = { ...ON_BACK, legL: bentLeg('L') };

/** A rolled towel or a round pillow on the mat, under the near leg. */
const roll = (x: number, r: number, long = 0.2): Thing => ({
  roll: [
    [x, MAT_TOP + r, 0.095 - long / 2],
    [x, MAT_TOP + r, 0.095 + long / 2],
  ],
  r,
  near: -0.08,
});
/** From the head to the feet, and no more: a body without a head is no nice picture. */
const STRETCHED_OUT: Scene['frame'] = { at: [0.1, 0.28], wide: 1.96 };
const KNEE_DOWN: Arrow = {
  way: [
    { joint: 'kneeR', plus: [0, 0.34, 0] },
    { joint: 'kneeR', plus: [0, 0.1, 0] },
  ],
};

/** The edge of a high bed: the lower legs hang down and do not touch the floor. */
const BED = 0.56;
const BED_EDGE: Thing = { bed: [-0.17, 0, 0], size: [0.94, BED, 1.4] };
type Knee = { bend: number; foot?: number; turn?: number };
/** The near leg is the sore one. The ankle of the good leg is right behind or in front of its ankle. */
const hanging = (sore: Knee, good: Knee): Pose => ({
  hips: [0, BED + 0.1, 0],
  face: 90,
  legL: { raise: 86, to: -8, turn: 10, ...good },
  legR: { raise: 87, to: -2, turn: 4, ...sore },
  ...arms({
    hand: [0, BED + 0.05, 0.25],
    elbow: [-1, 0, 0.3],
    along: [1, -0.2, 0],
    thumb: [0, 0, -1],
  }),
});

/** Well back on a chair, the far foot on the floor. */
const WELL_BACK: Pose = { ...seated(-0.1), legL: { stand: [0.31, 0, -0.1] } };

/** Standing up from a chair: the feet stay in their place. */
const rising = (hips: V, arm: Arm, more?: Pose): Pose => ({
  hips,
  face: 90,
  ...feet(90, { ahead: 0.36 }),
  armL: arm,
  armR: arm,
  ...more,
});

const STEP = 0.18;
const pipe = (from: V, to: V, r = 0.014): Thing => ({ roll: [from, to], r, of: 'steel' });
/** A rail on the far side of the step. */
const RAIL: Thing[] = [
  pipe([-0.4, 1.05, -0.36], [1, 1.05, -0.36], 0.02),
  pipe([-0.34, 0, -0.36], [-0.34, 1.04, -0.36]),
  pipe([0.94, 0, -0.36], [0.94, 1.04, -0.36]),
];
/** On the way up: the near foot is on the step, the far hand holds the rail. */
const climbing = (hips: V, foot: V, hand: number): Pose => ({
  hips,
  face: 90,
  legL: { stand: foot },
  legR: { stand: [0.34, STEP, 0.09] },
  armL: {
    hand: [hand, 1.09, -0.34],
    elbow: [-1, -1, -0.3],
    along: [1, -0.1, 0],
    thumb: [0, 0, 1],
    fist: 0.8,
  },
});

/** The back on a wall, the feet one step in front of it, the hips so high. */
const onWall = (high: number): Pose => ({
  hips: [0, high, 0],
  face: 90,
  ...feet(90, { ahead: 0.4 }),
});

const cloth = (from: Place, to: Place, near: number): Thing => ({
  band: [from, to],
  of: 'cloth',
  width: 13,
  near,
});
/** The end of a towel that hangs down from a hand. */
const end = (joint: 'gripL' | 'gripR', near: number): Thing => ({
  towel: [
    { joint, plus: [0.03, -0.17, 0] },
    { joint, plus: [0, -0.03, 0] },
  ],
  near,
});
const EDGE: Place = { joint: 'ballR', plus: [-0.028, -0.016, 0.035] };
/** A long towel around the sole of the near foot, held with both hands. */
const TOWEL: Thing[] = [
  end('gripL', -0.1),
  cloth({ joint: 'gripL' }, { joint: 'ballR', plus: [0.028, 0.016, -0.03] }, -0.1),
  end('gripR', -0.05),
  cloth({ joint: 'gripR' }, EDGE, -0.05),
  // In front of the foot, over its edge to the sole.
  cloth(EDGE, { joint: 'ballR', plus: [0.028, 0.016, 0.02] }, 0.1),
];
const pulling = (hand: V): Pose =>
  arms({ hand, elbow: [-0.2, -1, 0.6], thumb: [0, 1, 0], fist: 0.8 });

/** The near hand, pointing down and back, on its way from the hip to the foot. */
const behind = (hand: V, fist: number): Arm => ({
  hand,
  elbow: [-1, 0, 0.3],
  along: [-0.52, -0.85, 0],
  thumb: [0.85, -0.52, 0],
  fist,
});

export const scenes: Record<string, Scene> = {
  'quad-set': {
    things: [MAT, roll(0.45, 0.055)],
    view: { turn: 10, down: 12 },
    poses: [
      { ...RELAXED, legR: { ankle: [0.841, 0.11, 0.095], knee: [0, 1, 0], foot: -14 } },
      { ...RELAXED, legR: { ankle: [0.848, 0.125, 0.095], knee: [0, 1, 0], foot: 12 } },
    ],
    feel: [{ joint: 'hipR', to: 'kneeR', part: 0.62, plus: [0, 0.03, 0.05], r: 0.12 }],
    arrows: [KNEE_DOWN],
    frame: STRETCHED_OUT,
  },
  'heel-prop': {
    who: 'him',
    things: [MAT, roll(0.83, 0.05)],
    view: { turn: 10, down: 12 },
    poses: [
      { ...RELAXED, legR: { ankle: [0.833, 0.17, 0.095], knee: [0, 1, 0], foot: -8 } },
      { ...RELAXED, legR: { ankle: [0.8485, 0.17, 0.095], knee: [0, 1, 0], foot: -8 } },
    ],
    feel: [{ joint: 'kneeR', plus: [0, -0.04, 0.05], r: 0.1 }],
    arrows: [KNEE_DOWN],
    frame: STRETCHED_OUT,
  },
  'heel-slide': {
    things: [MAT],
    view: { turn: 12, down: 14 },
    poses: [
      { ...ON_BACK, legR: { ankle: [0.848, 0.11, 0.095], knee: [0, 1, 0], foot: 0 } },
      { ...ON_BACK, legR: { ankle: [0.62, 0.118, 0.095], knee: [0, 1, 0], foot: -6 } },
      { ...ON_BACK, legR: { ankle: [0.36, 0.1, 0.095], knee: [0, 1, 0], foot: -15 } },
    ],
    feel: [{ joint: 'kneeR', plus: [0, 0.02, 0.04], r: 0.11 }],
    arrows: [{ joint: 'heelR', beside: [0, -0.1], from: 0.02 }],
    frame: LYING,
  },
  'short-arc-quad': {
    who: 'him',
    things: [MAT, roll(0.425, 0.095, 0.3)],
    view: { turn: 22, down: 16 },
    poses: [
      { ...ON_BACK, legL: bentLeg('L', 0.46), legR: { raise: 20, bend: 44, foot: -5 } },
      { ...ON_BACK, legL: bentLeg('L', 0.46), legR: { raise: 20, bend: 0, foot: 10 } },
    ],
    feel: [{ joint: 'hipR', to: 'kneeR', part: 0.6, plus: [-0.02, 0.04, 0.05], r: 0.12 }],
    arrows: [{ joint: 'heelR', beside: [0.12, -0.02] }],
    frame: LYING,
  },
  'straight-leg-raise': {
    things: [MAT],
    view: { turn: 12, down: 14 },
    poses: [
      { ...BESIDE_BENT, legR: { raise: 0, foot: 5 } },
      { ...BESIDE_BENT, legR: { raise: 30, foot: 10 } },
    ],
    feel: [{ joint: 'hipR', to: 'kneeR', part: 0.6, plus: [-0.02, 0.04, 0.05], r: 0.13 }],
    arrows: [{ joint: 'heelR', beside: [0.12, -0.02] }],
    frame: LYING,
  },
  'assisted-knee-extension': {
    who: 'him',
    things: [BED_EDGE],
    view: { turn: 18, down: 10 },
    poses: [
      hanging({ bend: 84 }, { bend: 98, foot: -38 }),
      hanging({ bend: 4, foot: 5 }, { bend: 16, foot: -45 }),
    ],
    feel: [{ joint: 'kneeR', plus: [0, 0, 0.04], r: 0.11 }],
    arrows: [{ joint: 'heelR', beside: [0.13, -0.1] }],
    frame: { at: [0.1, 0.66], wide: 2.3 },
  },
  'assisted-knee-flexion': {
    things: [BED_EDGE],
    view: { turn: 18, down: 10 },
    poses: [
      hanging({ bend: 84 }, { bend: 68, turn: 16 }),
      hanging({ bend: 116 }, { bend: 98, turn: 18, foot: 14 }),
    ],
    feel: [{ joint: 'kneeR', plus: [0, 0, 0.04], r: 0.11 }],
    arrows: [{ joint: 'heelR', beside: [0, -0.12] }],
    frame: { at: [0.1, 0.66], wide: 2.3 },
  },
  'seated-knee-extension': {
    who: 'him',
    things: [CHAIR],
    view: { turn: 18, down: 10 },
    poses: [
      { ...WELL_BACK, legR: { raise: 82, bend: 82 } },
      { ...WELL_BACK, legR: { raise: 85, bend: 2, foot: 14 } },
    ],
    feel: [{ joint: 'hipR', to: 'kneeR', part: 0.6, plus: [0, 0.04, 0.04], r: 0.12 }],
    arrows: [{ joint: 'heelR', beside: [0.14, -0.02] }],
    frame: { at: [0.14, 0.66], wide: 2.1 },
  },
  'mini-squat': {
    things: [CHAIR_AHEAD],
    view: { turn: 14, down: 10 },
    poses: [HOLDING, { ...HOLDING, hips: [-0.16, 0.76, 0], tip: 24, back: [-6], neck: [-14] }],
    feel: [{ joint: 'hipR', to: 'kneeR', part: 0.6, plus: [0.03, 0.03, 0.05], r: 0.12 }],
    arrows: [
      {
        way: [
          { joint: 'hips', plus: [-0.08, 0.3, 0] },
          { joint: 'hips', plus: [-0.28, 0.04, 0] },
        ],
      },
    ],
    frame: WITH_CHAIR,
  },
  'sit-to-stand': {
    who: 'him',
    things: [CHAIR],
    view: { turn: 16, down: 10 },
    poses: [
      rising([0.06, SEAT + 0.105, 0], { raise: 40, bend: 50 }),
      // The nose comes over the toes, then the hips leave the chair.
      rising([0.13, SEAT + 0.125, 0], { raise: 76, bend: 20 }, { tip: 38, neck: [-20] }),
      rising([0.27, 0.77, 0], { raise: 58, bend: 14 }, { tip: 27, neck: [-14] }),
      rising([0.35, 0.914, 0], { raise: 6, bend: 14 }),
    ],
    feel: [{ joint: 'hipR', to: 'kneeR', part: 0.55, plus: [0.03, 0, 0.05], r: 0.13 }],
    arrows: [
      {
        way: [
          [0.58, 0.62, 0],
          [0.76, 0.84, 0],
          [0.78, 1.26, 0],
        ],
      },
    ],
    frame: { at: [0.16, 0.8], wide: 2.45 },
  },
  'step-up': {
    things: [{ box: [0.42, 0, 0], size: [0.5, STEP, 0.6] }, ...RAIL],
    view: { turn: 16, down: 10 },
    poses: [
      climbing([0, 0.908, 0], [-0.1, 0, -0.09], 0.26),
      // The other foot goes over the edge of the step.
      climbing([0.24, 1.06, 0], [0.04, STEP + 0.08, -0.09], 0.42),
      climbing([0.34, STEP + 0.914, 0], [0.34, STEP, -0.09], 0.52),
    ],
    feel: [{ joint: 'hipR', to: 'kneeR', part: 0.55, plus: [0.03, 0, 0.05], r: 0.13 }],
    arrows: [{ joint: 'hips', beside: [-0.34, -0.14] }],
    frame: { at: [0.2, 0.885], wide: 2.8 },
  },
  'wall-sit': {
    who: 'him',
    things: [{ box: [-0.14, 0, 0], size: [0.08, 1.9, 0.7], of: 'wall', near: -1 }],
    view: { turn: 12, down: 8 },
    poses: [onWall(0.811), onWall(0.63)],
    feel: [{ joint: 'hipR', to: 'kneeR', part: 0.55, plus: [0, 0.04, 0.05], r: 0.13 }],
    arrows: [
      {
        way: [
          { joint: 'chest', plus: [0.3, 0.26, 0] },
          { joint: 'chest', plus: [0.3, -0.06, 0] },
        ],
      },
    ],
    frame: { at: [0.12, 0.8], wide: 2.4 },
  },
  'hamstring-stretch': {
    things: [MAT, ...TOWEL],
    view: { turn: 14, down: 14 },
    poses: [
      { ...ON_BACK, legR: { raise: 0, foot: 5 }, ...pulling([0.02, 0.36, 0.1]) },
      { ...ON_BACK, legR: { raise: 72, bend: 4, foot: 8 }, ...pulling([-0.1, 0.46, 0.1]) },
    ],
    feel: [{ joint: 'hipR', to: 'kneeR', part: 0.55, plus: [0.05, 0, 0.04], r: 0.13 }],
    arrows: [{ joint: 'heelR', beside: [0.14, 0.02], from: 0.2 }],
    frame: { at: [0.03, 0.46], wide: 2.12 },
  },
  'standing-knee-bend': {
    who: 'him',
    things: [CHAIR_AHEAD],
    view: { turn: 14, down: 10 },
    poses: [
      { ...HOLDING, legR: { raise: 0, bend: 0 } },
      // The toes come up first, so that they do not touch the floor.
      { ...HOLDING, legR: { raise: 0, bend: 44, foot: 26 } },
      { ...HOLDING, legR: { raise: 0, bend: 88, foot: 5 } },
    ],
    feel: [{ joint: 'hipR', to: 'kneeR', part: 0.6, plus: [-0.03, 0, 0.05], r: 0.11 }],
    arrows: [{ joint: 'heelR', beside: [-0.1, -0.06] }],
    frame: WITH_CHAIR,
  },
  'thigh-stretch': {
    things: [CHAIR_AHEAD],
    view: { turn: 14, down: 10 },
    poses: [
      { ...HOLDING, legR: { raise: 0, bend: 0 }, armR: behind([0, 0.8, 0.22], 0.2) },
      { ...HOLDING, legR: { raise: 0, bend: 60, foot: 20 }, armR: behind([-0.14, 0.82, 0.2], 0.2) },
      {
        ...HOLDING,
        legR: { raise: 0, bend: 145, foot: -25 },
        armR: behind([-0.235, 0.856, 0.124], 0.8),
      },
    ],
    feel: [{ joint: 'hipR', to: 'kneeR', part: 0.55, plus: [0.03, 0, 0.05], r: 0.13 }],
    arrows: [{ joint: 'heelR', beside: [-0.12, -0.06] }],
    frame: WITH_CHAIR,
  },
};
