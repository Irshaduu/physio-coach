import type { V } from '../math.ts';
import { type Arm, between, type Pose } from '../pose.ts';
import type { Scene } from '../scene.ts';
import type { Thing } from '../things.ts';
import { CHAIR, MAT_TOP, ON_FOURS, SIT, stand } from './basics.ts';

const ON_MAT = MAT_TOP + 0.03;
/** A hand that lies flat: its fingers are straight. */
const FLAT = { fist: -0.05 };

/** The same on both sides. `out` is 1 for the left arm and -1 for the right one. */
const both = (arm: (out: 1 | -1) => Arm) => ({ armL: arm(1), armR: arm(-1) });

/** On hands and knees, the fingers flat on the mat. */
const FOURS: Pose = {
  ...ON_FOURS,
  armL: { ...ON_FOURS.armL, along: [1, -0.13, 0], ...FLAT } as Arm,
  armR: { ...ON_FOURS.armR, along: [1, -0.13, 0], ...FLAT } as Arm,
};
const SHORT_MAT: Thing = { box: [-0.3, 0, 0], size: [1.6, MAT_TOP, 0.64], of: 'mat', near: -2 };

/** The outline of a shoulder blade on the shirt, seen from behind. It goes along with the elbow. */
function blade(side: 'L' | 'R'): Thing {
  const out = side === 'L' ? -1 : 1;
  const at = (x: number, y: number) => ({
    joint: `elbow${side}` as const,
    plus: [out * (x - 0.206), y - 1.005, 0.16] as V,
  });
  const line = [
    at(0.135, 1.292),
    at(0.09, 1.282),
    at(0.066, 1.25),
    at(0.064, 1.195),
    at(0.08, 1.14),
    at(0.1, 1.125),
    at(0.122, 1.15),
    at(0.145, 1.2),
  ];
  return { band: line, of: 'wood', width: 0.9, near: 0.3 };
}

/** On the right side with the knees bent: both arms in front, and the upper one opened. */
const book = (open: boolean): Pose => ({
  hips: [0.05, 0.205, -0.12],
  roll: -84,
  // The lower shoulder stays on the mat while the chest turns up.
  back: open ? [-18, -8, 29] : [0],
  chest: open ? [-8, 2, 41] : [0, 0, -8],
  neck: open ? [4, 6, 12] : [0],
  head: open ? [4, 4, 14] : [0],
  shoulderL: [0, open ? 0 : 0.05],
  shoulderR: [0, open ? 0 : 0.02],
  armL: open
    ? { raise: 100, to: 98, bend: 4, palm: -10, wrist: [0], ...FLAT }
    : { raise: 90, to: -27, bend: 4, palm: -30, wrist: [-36], ...FLAT },
  armR: {
    hand: [-0.32, ON_MAT, 0.36],
    elbow: [1, 0, 0],
    thumb: [-1, 0, 0],
    along: [0, 0, 1],
    ...FLAT,
  },
  legR: { ankle: [0.51, MAT_TOP + 0.035, 0.09], knee: [0.2, 0.02, 1], foot: -20 },
  legL: { ankle: [0.51, MAT_TOP + 0.11, 0.09], knee: [0.2, 0.1, 1], foot: -20 },
});

/** The left arm lies under the body, its shoulder and the head are on the mat. */
const THREADED: Pose = {
  ...FOURS,
  hips: [-0.328, 0.481, 0],
  tip: 134,
  back: [3, -3, -27],
  chest: [-8, -8, -44],
  neck: [0, -8, -2],
  head: [0, -7, -2],
  shoulderL: [0, 0.03],
  armL: {
    hand: [-0.17, ON_MAT, 0.49],
    elbow: [-1, 0, 0],
    thumb: [1, 0, 0],
    along: [0, -0.1, 1],
    ...FLAT,
  },
  armR: {
    hand: [0.41, ON_MAT, 0.18],
    elbow: [0, 1, 0.6],
    thumb: [0, 0, -1],
    along: [1, -0.13, 0],
    ...FLAT,
  },
};

const POST = 0.455;
/** An open doorway: the frame, with a piece of the wall on both sides. */
const DOORWAY: Thing[] = [
  { box: [0, 1.94, 0], size: [2 * POST + 0.06, 0.09, 0.05], of: 'wood', near: 0.13 },
  ...([1, -1] as const).flatMap((side): Thing[] => [
    { box: [side * POST, 0, 0], size: [0.06, 1.94, 0.05], of: 'wood', near: 0.12 },
    { box: [side * (POST + 0.28), 0, 0], size: [0.5, 2.03, 0.035], of: 'wall', near: 0.11 },
  ]),
];
/** The forearms stand on the side of the frame where the person comes from. */
const inDoorway = (chest: number, L: number, R: number, heel = 0): Pose => ({
  hips: [0, heel ? 0.892 : 0.914, chest],
  legL: { stand: [0.09, 0, L] },
  legR: { stand: [-0.09, 0, R], heel },
  ...both((out) => ({
    hand: [out * 0.425, 1.5, -0.06],
    elbow: [out, -1, -0.35],
    thumb: [-out, 0, 0],
    along: [0, 1, 0],
    ...FLAT,
  })),
});

/** Hands behind the head, elbows out. `x` and `y`: where the wrists are, seen from its middle. */
const heldHead = (x: number, y: number) =>
  both((out) => ({
    hand: { joint: 'head', plus: [x, y, -out * 0.125] },
    elbow: [0.25, 0.1, -out],
    thumb: [0, -1, 0],
    along: [-0.75, 0.1, out * 0.75],
    ...FLAT,
  }));

const WALL = -0.112;
/** Back, head, elbows and hands on the wall. */
const onWall = (x: number, y: number): Pose => ({
  ...stand(0, { ahead: 0.05 }),
  ...both((out) => ({
    hand: [out * x, y, WALL + 0.03],
    elbow: [out, -1, -0.28],
    thumb: [-out, 0, 0],
    along: [0, 1, 0],
    ...FLAT,
  })),
});

const DOOR = 0.78;
const TIED: V = [DOOR - 0.065, 1, -0.03];
const row = (x: number, z: number, elbow: V): Pose => ({
  ...stand(90),
  hips: [-0.3, 0.914, 0],
  legL: { stand: [-0.33, 0, -0.1] },
  legR: { stand: [-0.27, 0, 0.1] },
  ...both((out) => ({
    hand: [x, 1.07, -out * z],
    elbow: [elbow[0], elbow[1], -out * elbow[2]],
    thumb: [0, 1, 0],
    fist: 0.85,
  })),
});

export const scenes: Record<string, Scene> = {
  'shoulder-blade-squeeze': {
    things: [blade('L'), blade('R')],
    view: { down: 12 },
    poses: [
      {
        ...stand(180),
        ...both(() => ({ raise: 10, to: 90, bend: 10 })),
        shoulderL: [0, 0.015],
        shoulderR: [0, 0.015],
      },
      {
        ...stand(180),
        ...both(() => ({ raise: 15, to: 165, bend: 14, palm: 20 })),
        chest: [-6],
        neck: [5],
        shoulderL: [-0.008, -0.04],
        shoulderR: [-0.008, -0.04],
      },
    ],
    feel: [{ joint: 'chest', plus: [0, 0.05, 0.1], r: 0.085 }],
    arrows: ([-1, 1] as const).map((side) => ({
      way: [
        { joint: 'chest', plus: [side * 0.17, -0.11, 0.15] },
        { joint: 'chest', plus: [side * 0.045, -0.11, 0.15] },
      ],
    })),
    frame: { at: [0, 1.2], wide: 1.36 },
  },

  'cat-cow': {
    who: 'him',
    moves: 'back',
    pace: 7000,
    things: [SHORT_MAT],
    view: { turn: 14, down: 9 },
    // Hands and knees stay where they are, only the back moves.
    poses: [
      {
        ...FOURS,
        hips: [-0.312, 0.529, 0],
        tip: 37,
        back: [40],
        chest: [35],
        neck: [22],
        head: [18],
        belly: 0,
      },
      {
        ...FOURS,
        hips: [-0.311, 0.491, 0],
        tip: 120,
        back: [-45],
        chest: [-18],
        neck: [-16],
        head: [-18],
        belly: 0.7,
      },
    ],
    feel: [
      { joint: 'waist', plus: [0, 0.05, 0.05], r: 0.12 },
      { joint: 'chest', to: 'neck', part: 0.3, plus: [0, 0.06, 0.05], r: 0.12 },
    ],
    arrows: [
      {
        way: [
          [-0.12, 0.89, 0],
          [-0.12, 0.7, 0],
        ],
        both: true,
      },
    ],
    frame: { at: [-0.3, 0.4], wide: 1.75 },
  },

  'open-book': {
    things: [
      { box: [0, 0, 0.05], size: [1.9, MAT_TOP, 1.1], of: 'mat', near: -2 },
      {
        roll: [
          [-0.54, 0.075, -0.32],
          [-0.54, 0.075, 0],
        ],
        r: 0.055,
        of: 'cloth',
        near: -0.4,
      },
    ],
    view: { turn: 16, down: 36 },
    poses: [book(false), book(true)],
    feel: [{ joint: 'shoulderL', to: 'chest', part: 0.4, plus: [0, 0.03, 0.05], r: 0.13 }],
    arrows: [{ joint: 'palmL', beside: [0, -0.12], from: 0.5, to: 0.92 }],
    frame: { at: [-0.05, 0.28], wide: 2.25 },
  },

  'thread-the-needle': {
    who: 'him',
    things: [{ box: [-0.2, 0, 0.1], size: [1.62, MAT_TOP, 0.95], of: 'mat', near: -2 }],
    view: { turn: 30, down: 16 },
    poses: [
      FOURS,
      {
        ...between(FOURS, THREADED, 0.5),
        // Half-way the little finger is below: the hand turns from palm down to palm up.
        armL: {
          hand: [-0.06, ON_MAT + 0.01, 0.16],
          elbow: [-1, 0, 0],
          thumb: [0, 1, 0],
          along: [0.6, -0.1, 1],
          ...FLAT,
        },
      },
      THREADED,
    ],
    feel: [{ joint: 'chest', to: 'shoulderR', part: 0.45, plus: [0, 0.03, 0], r: 0.12 }],
    arrows: [{ joint: 'palmL', beside: [-0.04, -0.09], from: 0.55, to: 1 }],
    frame: { at: [-0.22, 0.34], wide: 1.9 },
  },

  'doorway-stretch': {
    things: DOORWAY,
    view: { turn: 16, down: 14 },
    poses: [inDoorway(-0.12, -0.14, -0.14), inDoorway(0.03, 0.22, -0.2, 12)],
    feel: [
      { joint: 'shoulderL', plus: [-0.03, -0.02, 0.06], r: 0.1 },
      { joint: 'shoulderR', plus: [0.03, -0.02, 0.06], r: 0.1 },
    ],
    arrows: [
      {
        way: [
          [0.29, 0, -0.25],
          [0.29, 0, 0.4],
        ],
      },
    ],
    frame: { at: [0, 0.94], wide: 2.9 },
  },

  'chair-back-bend': {
    who: 'him',
    things: [CHAIR],
    view: { turn: 18, down: 8 },
    poses: [
      { ...SIT, hips: [-0.095, 0.555, 0], ...heldHead(-0.07, -0.05) },
      // Only the upper back bends, over the top of the chair.
      {
        ...SIT,
        hips: [-0.095, 0.555, 0],
        chest: [-32],
        neck: [-3],
        head: [-5],
        ...heldHead(-0.03, -0.085),
      },
    ],
    feel: [{ joint: 'chest', to: 'neck', part: 0.5, plus: [0.09, 0.02, 0.03], r: 0.12 }],
    arrows: [{ joint: 'head', beside: [-0.04, 0.2] }],
    frame: { at: [0.08, 0.72], wide: 2.1 },
  },

  'wall-slide': {
    things: [{ box: [0, 0, WALL - 0.03], size: [1.7, 2.08, 0.06], of: 'wall', near: -2 }],
    view: { turn: 14, down: 8 },
    poses: [onWall(0.44, 1.5), onWall(0.34, 1.745)],
    feel: [
      { joint: 'shoulderL', plus: [-0.02, -0.06, 0.05], r: 0.09 },
      { joint: 'shoulderR', plus: [0.02, -0.06, 0.05], r: 0.09 },
    ],
    arrows: ([1, -1] as const).map((side) => ({
      way: [
        [side * 0.62, 1.45, WALL],
        [side * 0.58, 1.78, WALL],
      ],
    })),
    frame: { at: [0, 0.99], wide: 2.8 },
  },

  'band-row': {
    who: 'him',
    things: [
      { box: [DOOR + 0.02, 0, -0.32], size: [0.045, 2.02, 0.8], of: 'wood', near: -1 },
      { box: [DOOR + 0.02, 0, -1], size: [0.09, 2.12, 0.55], of: 'wall', near: -2 },
      {
        roll: [
          [DOOR - 0.06, 1, 0],
          [DOOR - 0.06, 1, -0.11],
        ],
        r: 0.012,
        of: 'steel',
      },
      {
        roll: [
          [DOOR + 0.09, 1, 0],
          [DOOR + 0.09, 1, -0.11],
        ],
        r: 0.012,
        of: 'steel',
      },
      { band: [{ joint: 'gripL' }, TIED], near: -0.1 },
      { band: [{ joint: 'gripR' }, TIED], near: 0.1 },
    ],
    view: { turn: 12, down: 10 },
    poses: [
      row(0.13, 0.14, [-0.3, -1, 0.3]),
      {
        ...row(-0.24, 0.19, [-1, -0.2, 0.15]),
        chest: [-6],
        neck: [4],
        shoulderL: [0, -0.03],
        shoulderR: [0, -0.03],
      },
    ],
    feel: [{ joint: 'chest', to: 'neck', part: 0.4, plus: [-0.08, 0, 0.04], r: 0.11 }],
    arrows: [{ joint: 'elbowR', beside: [-0.03, -0.12] }],
    frame: { at: [0.17, 0.94], wide: 2.7 },
  },
};
