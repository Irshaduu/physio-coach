import type { V } from '../math.ts';
import { between, type Pose } from '../pose.ts';
import type { Scene } from '../scene.ts';
import type { Thing } from '../things.ts';
import { CHAIR, MAT_TOP, ON_FOURS, SIT, stand } from './basics.ts';
import { arms, FLAT, onMat, SHORT_MAT, way } from './lower-back.ts';

/** Seen from behind: the shoulders and the elbows go back. */
const fromBehind = (squeezed: boolean): Pose => ({
  ...stand(180),
  chest: [squeezed ? -6 : 0],
  neck: [squeezed ? 5 : 0],
  shoulderL: squeezed ? [-0.008, -0.04] : [0, 0.015],
  shoulderR: squeezed ? [-0.008, -0.04] : [0, 0.015],
  ...arms((out) => ({
    hand: [-out * (squeezed ? 0.228 : 0.262), squeezed ? 0.787 : 0.795, 0.01],
    elbow: [-out * 0.4, 0, 1],
    thumb: [-out * (squeezed ? 0.8 : 0.3), 0, -1],
  })),
});
/** The outline of a shoulder blade on the shirt. It moves towards the spine. */
function blade(side: 1 | -1): Thing {
  const line = (inwards: number, down: number): V[] =>
    [
      [0.135, 1.292, 0.085],
      [0.09, 1.282, 0.1],
      [0.066, 1.25, 0.105],
      [0.064, 1.195, 0.105],
      [0.08, 1.14, 0.1],
      [0.1, 1.125, 0.095],
      [0.122, 1.15, 0.088],
      [0.145, 1.2, 0.075],
    ].map(([x = 0, y = 0, z = 0]) => [side * (x - inwards), y - down, z]);
  return { band: line(0, 0), to: { band: line(0.034, 0.008) }, of: 'wood', width: 0.9, near: 0.3 };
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
    hand: [-0.32, MAT_TOP + 0.03, 0.36],
    elbow: [1, 0, 0],
    along: [0, 0, 1],
    thumb: [-1, 0, 0],
    ...FLAT,
  },
  legR: { ankle: [0.51, MAT_TOP + 0.035, 0.09], knee: [0.2, 0.02, 1], foot: -20 },
  legL: { ankle: [0.51, MAT_TOP + 0.11, 0.09], knee: [0.2, 0.1, 1], foot: -20 },
});

/** The left arm lies under the body, palm up. Its shoulder and the head are on the mat. */
const THREADED: Pose = {
  ...ON_FOURS,
  hips: [-0.328, 0.481, 0],
  tip: 134,
  back: [3, -3, -27],
  chest: [-8, -8, -44],
  neck: [0, -8, -2],
  head: [0, -7, -2],
  shoulderL: [0, 0.03],
  armL: {
    hand: [-0.17, MAT_TOP + 0.03, 0.49],
    elbow: [-1, 0, 0],
    along: [0, -0.1, 1],
    thumb: [1, 0, 0],
    ...FLAT,
  },
  armR: onMat(0.41, 0.18, 1, [0, 1, 0.6]),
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
/** The forearms stand on the side of the frame where the person comes from. The left foot steps. */
const inDoorway = (hips: V, step: V): Pose => ({
  hips,
  legL: { stand: step },
  legR: { stand: [-0.09, 0, -0.14] },
  ...arms((out) => ({
    hand: [out * 0.425, 1.5, -0.06],
    elbow: [out, -1, -0.35],
    along: [0, 1, 0],
    thumb: [-out, 0, 0],
    ...FLAT,
  })),
});

/** Well back on the chair, hands behind the head. `x` and `y`: the wrists, from its middle. */
const heldHead = (x: number, y: number): Pose => ({
  ...SIT,
  hips: [-0.095, 0.555, 0],
  ...arms((out) => ({
    hand: { joint: 'head', plus: [x, y, -out * 0.125] },
    elbow: [0.02, 0.12, -out],
    along: [-0.75, 0.1, out * 0.75],
    thumb: [0, -1, 0],
    ...FLAT,
  })),
});

const WALL = -0.112;
/** Back, head, elbows and hands on the wall. */
const onWall = (x: number, y: number): Pose => ({
  ...stand(0, { ahead: 0.05 }),
  ...arms((out) => ({
    hand: [out * x, y, WALL + 0.03],
    elbow: [out, -1, -0.28],
    along: [0, 1, 0],
    thumb: [-out, 0, 0],
    ...FLAT,
  })),
});

const DOOR = 0.78;
const handle = (x: number, near: number): Thing => {
  const [from, to]: [V, V] = [
    [x, 1, 0],
    [x, 1, -0.11],
  ];
  return { roll: [from, to], r: 0.012, of: 'steel', near };
};
/** Looking to the door. The hands with the band are so far in front and to the side. */
const row = (x: number, z: number, elbow: V): Pose => ({
  ...stand(90),
  hips: [-0.3, 0.914, 0],
  legL: { stand: [-0.33, 0, -0.1] },
  legR: { stand: [-0.27, 0, 0.1] },
  ...arms((out) => ({
    hand: [x, 1.07, -out * z],
    elbow: [elbow[0], elbow[1], -out * elbow[2]],
    thumb: [0, 1, 0],
    fist: 0.85,
  })),
});

export const scenes: Record<string, Scene> = {
  'shoulder-blade-squeeze': {
    things: [blade(-1), blade(1)],
    view: { down: 12 },
    poses: [fromBehind(false), fromBehind(true)],
    feel: [{ joint: 'chest', plus: [0, 0.05, 0.1], r: 0.085 }],
    arrows: [
      way([-0.17, 1.045, 0.15], [-0.045, 1.045, 0.15]),
      way([0.17, 1.045, 0.15], [0.045, 1.045, 0.15]),
    ],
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
        ...ON_FOURS,
        hips: [-0.312, 0.529, 0],
        tip: 37,
        back: [40],
        chest: [35],
        neck: [22],
        head: [18],
        belly: 0,
      },
      {
        ...ON_FOURS,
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
    arrows: [{ ...way([-0.12, 0.89, 0], [-0.12, 0.7, 0]), both: true }],
    frame: { at: [-0.3, 0.4], wide: 1.75 },
  },

  'open-book': {
    things: [
      { box: [0, 0, 0.05], size: [1.9, MAT_TOP, 1.1], of: 'mat', near: -2 },
      // A pillow under the head.
      {
        roll: [
          [-0.54, 0.075, -0.32],
          [-0.54, 0.075, 0],
        ],
        r: 0.055,
        near: -0.4,
      },
    ],
    view: { turn: 16, down: 36 },
    poses: [book(false), book(true)],
    feel: [{ joint: 'shoulderL', to: 'chest', part: 0.4, plus: [0, 0.03, 0.05], r: 0.13 }],
    arrows: [{ joint: 'palmL', beside: [0, -0.12], from: 0.5, to: 0.92 }],
    frame: { at: [-0.05, 0.36], wide: 2.35 },
  },

  'thread-the-needle': {
    who: 'him',
    things: [{ box: [-0.2, 0, 0.1], size: [1.62, MAT_TOP, 0.95], of: 'mat', near: -2 }],
    view: { turn: 30, down: 16 },
    poses: [
      ON_FOURS,
      {
        ...between(ON_FOURS, THREADED, 0.5),
        // Half-way the thumb is up: the hand turns from palm down to palm up.
        armL: {
          hand: [-0.06, MAT_TOP + 0.04, 0.16],
          elbow: [-1, 0, 0],
          along: [0.6, -0.1, 1],
          thumb: [0, 1, 0],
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
    poses: [
      inDoorway([0, 0.914, -0.12], [0.09, 0, -0.14]),
      inDoorway([0, 0.906, -0.045], [0.09, 0.05, 0.02]),
      inDoorway([0, 0.897, 0.03], [0.09, 0, 0.19]),
    ],
    feel: [
      { joint: 'shoulderL', plus: [-0.03, -0.02, 0.06], r: 0.1 },
      { joint: 'shoulderR', plus: [0.03, -0.02, 0.06], r: 0.1 },
    ],
    arrows: [way([0.29, 0, -0.25], [0.29, 0, 0.4])],
    frame: { at: [0, 0.94], wide: 2.9 },
  },

  'chair-back-bend': {
    who: 'him',
    things: [CHAIR],
    view: { turn: 18, down: 8 },
    // Only the upper back bends, over the top of the chair.
    poses: [
      heldHead(-0.07, -0.05),
      { ...heldHead(-0.03, -0.085), chest: [-32], neck: [-3], head: [-5] },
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
    arrows: [
      way([0.62, 1.45, WALL], [0.58, 1.78, WALL]),
      way([-0.62, 1.45, WALL], [-0.58, 1.78, WALL]),
    ],
    frame: { at: [0, 0.99], wide: 2.8 },
  },

  'band-row': {
    who: 'him',
    things: [
      // A closed door that is seen from its edge, a handle on each side, and the wall behind it.
      { box: [DOOR + 0.02, 0, -0.32], size: [0.045, 2.02, 0.8], of: 'wood' },
      { box: [DOOR + 0.02, 0, -1], size: [0.09, 2.12, 0.55], of: 'wall' },
      handle(DOOR - 0.06, -0.1),
      handle(DOOR + 0.09, -0.25),
      { band: [{ joint: 'gripL' }, [DOOR - 0.065, 1, -0.03]], near: -0.1 },
      { band: [{ joint: 'gripR' }, [DOOR - 0.065, 1, -0.03]], near: 0.1 },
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
