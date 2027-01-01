import { cos, cross, go, sin, unit, type V } from '../math.ts';
import type { Arm, Pose } from '../pose.ts';
import type { Scene } from '../scene.ts';
import type { Thing } from '../things.ts';
import { KNEES_BENT, MAT, ON_SIDE, stand } from './basics.ts';

const both = (arm: Arm) => ({ armL: arm, armR: arm });

/** Bent forward, the far hand on the table, the near arm hangs from the shoulder. */
const hanging = (swing: number): Pose => ({
  ...stand(90, { wide: 0.11 }),
  hips: [-0.13 + swing / 900, 0.885, 0],
  tip: 44,
  back: [18],
  chest: [6],
  neck: [-8],
  head: [-4],
  armL: { hand: [0.4, 0.77, -0.24], elbow: [-0.6, -0.3, -1], along: [1, 0, 0.1], thumb: [0, 0, 1] },
  armR: { raise: 68 + swing, to: 0, bend: 6 },
});

/** Both shoulders up and to the front by so much. */
const shoulders = (up: number, front: number): Pose => ({
  ...stand(45),
  shoulderL: [up, front],
  shoulderR: [up, front],
});

/** A wall on the right side, this far from the feet. */
const wall = (x: number): Thing => ({
  box: [x + 0.4, 0, -0.38],
  size: [0.8, 2.4, 1],
  of: 'wall',
  near: -1,
});

/** The finger tips on the wall, the hand leaning to it by so much. */
const climbing = (hand: V, elbow: V, lean: number): Pose => ({
  ...stand(90),
  armR: { hand, elbow, thumb: [0, 0, -1], along: [lean, 1, 0], fist: 0.25 },
});

/** Both palms on the wall, the body straight and leaning forward by so many degrees. */
const leaning = (tip: number, x: number, y: number): Pose => {
  const arm = (side: 1 | -1): Arm => ({
    hand: [0.665, 1.1, side * 0.17],
    elbow: [-0.3, -1, side * 0.5],
    thumb: [0, 0, -side],
    along: [0, 1, 0],
    fist: 0,
  });
  return { ...stand(90), hips: [x, y, 0], tip, armL: arm(-1), armR: arm(1) };
};

/** A stick in both fists of somebody on their back. It goes on so far behind each of them. */
const stick = (beyond: number): Thing => ({
  roll: [
    { joint: 'gripL', plus: [0, 0, -beyond] },
    { joint: 'gripR', plus: [0, 0, beyond] },
  ],
  r: 0.013,
  of: 'wood',
});
/** The arms almost straight, lifted by so many degrees. */
const lifted = (raise: number): Pose => ({
  ...KNEES_BENT,
  ...both({ raise, to: 6, bend: 3, palm: -90, fist: 0.8 }),
});
/** The elbow at the side, the forearm up, the hand turned out by so many degrees. */
const upright = (turn: number): Arm => ({
  raise: 4,
  to: 40,
  bend: 88,
  turn,
  palm: -90,
  fist: 0.8,
});

/** Elbows at the sides, bent, palms up, the hands turned out by so many degrees. */
const turned = (turn: number): Pose => ({
  ...stand(0),
  ...both({ raise: 3, to: 60, bend: 88, turn, fist: 0.8, palm: 90 }),
});
/** The same with one arm, the thumb up. */
const atDoor = (turn: number): Pose => ({
  ...stand(0),
  armR: { raise: 8, to: 10, bend: 86, turn, fist: 0.8 },
});
/** A door in a wall on the left side, with a handle at the height of the elbow. */
const HANDLE: V = [-0.68, 1.02, 0.24];
const DOOR: Thing[] = [
  { box: [-0.8, 0, 0.5], size: [0.05, 2.4, 2.4], of: 'wall', near: -2.5 },
  { box: [-0.775, 0, 0], size: [0.05, 2.05, 0.86], of: 'wood', near: -1.5 },
  { roll: [[-0.735, 1.02, 0.24], HANDLE], r: 0.012, of: 'steel' },
  { roll: [HANDLE, [-0.68, 1.02, 0.12]], r: 0.012, of: 'steel' },
];

/** The left arm goes this far across the chest, the right hand holds it above the elbow. */
const across = (raise: number, to: number, ahead: number, hand: V): Pose => ({
  ...stand(0),
  shoulderL: [0, ahead],
  armL: { raise, to, bend: 7 },
  armR: { hand, elbow: [-0.4, -1, 0.2], along: [0.1, 1, -0.1], thumb: [-0.85, 0, 0.5], fist: 0.45 },
});
const HANGING: Arm = {
  hand: [-0.204, 0.77, 0.068],
  elbow: [-0.2, 0, -1],
  along: [-0.09, -0.97, 0.22],
  thumb: [0, 0.2, 1],
  fist: 0.12,
};

/** Seen from behind: the right hand above, over its shoulder, the left one behind the lower back. */
const behindBack = (above: [hand: V, elbow: V], below: [hand: V, elbow: V]): Pose => ({
  ...stand(180),
  armR: { hand: above[0], elbow: above[1], along: [-0.1, -1, 0.1], thumb: [1, 0, 0], fist: 0.9 },
  armL: { hand: below[0], elbow: below[1], along: [0.95, 0.25, 0], thumb: [-0.3, 1, 0], fist: 0.9 },
});

/**
 * On the right side, the lower elbow in front of the shoulder. Its forearm goes down from upright by
 * so many degrees. The upper hand lies on its back, below the wrist, and pushes.
 */
const pushed = (down: number): Pose => {
  const [up, feet]: [V, V] = [
    [0.087, 0.996, 0],
    [0.996, -0.087, 0],
  ];
  const elbow: V = [-0.374, 0.074, 0.215];
  const forearm = go([0, 0, 0], [up, cos(down)], [feet, sin(down)]);
  const push = go([0, 0, 0], [feet, cos(down)], [up, -sin(down)]);
  const along = unit(go([0, 0, 0.85], [forearm, -0.2]));
  return {
    ...ON_SIDE,
    hips: [0, 0.2, -0.1],
    roll: -85,
    neck: [0, 0],
    shoulderR: [0, 0.04],
    armR: { raise: 90, to: 0, bend: 90, turn: -90 - down },
    armL: {
      hand: go(elbow, [forearm, 0.17], [push, -0.045], [along, -0.075]),
      along,
      thumb: cross(push, along),
      elbow: [1, 0.7, 0],
      fist: 0.25,
    },
  };
};

export const scenes: Record<string, Scene> = {
  pendulum: {
    who: 'him',
    things: [{ table: [0.58, 0, -0.5], size: [0.8, 0.74, 0.7], near: -0.4 }],
    view: { turn: 14, down: 12 },
    moves: 'back',
    pace: 2600,
    poses: [hanging(-18), hanging(18)],
    feel: [{ joint: 'shoulderR', r: 0.11 }],
    arrows: [{ joint: 'palmR', beside: [0, -0.14], both: true }],
    frame: { at: [0.2, 0.62], wide: 1.96 },
  },
  'shoulder-rolls': {
    view: { down: 8 },
    moves: 'round',
    pace: 5000,
    poses: [
      shoulders(0, 0.02),
      shoulders(0.06, 0),
      shoulders(0.025, -0.05),
      shoulders(-0.012, -0.015),
    ],
    feel: [
      { joint: 'neck', to: 'shoulderR', part: 0.5, plus: [0, 0.02, 0], r: 0.07 },
      { joint: 'neck', to: 'shoulderL', part: 0.5, plus: [0, 0.02, 0], r: 0.07 },
    ],
    arrows: [
      { around: { joint: 'shoulderR', plus: [-0.05, 0.01, 0] }, r: 0.12, start: 10, turn: 290 },
      { around: { joint: 'shoulderL', plus: [0.07, 0, 0] }, r: 0.105, start: 10, turn: 290 },
    ],
    frame: { at: [0, 1.3], wide: 1.15 },
  },
  'wall-climb': {
    who: 'him',
    things: [wall(0.4)],
    view: { turn: 8, down: 8 },
    poses: [
      climbing([0.3, 1, 0.1], [-0.6, -1, 0.5], 0.6),
      climbing([0.322, 1.62, 0.1], [0.2, -1, 0.5], 0.35),
    ],
    feel: [{ joint: 'shoulderR', plus: [0.02, -0.02, 0.03], r: 0.11 }],
    arrows: [{ joint: 'palmR', beside: [-0.06, 0.02], to: 0.55 }],
    frame: { at: [0.02, 1.22], wide: 1.7 },
  },
  'stick-lift': {
    things: [MAT, stick(0.16)],
    view: { turn: 20, down: 22 },
    poses: [lifted(40), lifted(160)],
    feel: [{ joint: 'shoulderR', r: 0.11 }],
    arrows: [{ joint: 'gripR', beside: [0, 0.08], from: 0.15, to: 0.9 }],
    frame: { at: [-0.05, 0.4], wide: 2.3 },
  },
  'stick-side-push': {
    who: 'him',
    things: [MAT, stick(0.1)],
    // From the feet, where the stick goes from one side to the other.
    view: { turn: 62, down: 44 },
    poses: [
      { ...KNEES_BENT, ...both(upright(0)) },
      { ...KNEES_BENT, armL: upright(-46), armR: upright(50) },
    ],
    feel: [{ joint: 'shoulderR', plus: [0, 0.06, 0], r: 0.1 }],
    arrows: [{ joint: 'gripR', beside: [-0.19, 0.04], from: 0.15, to: 1 }],
    frame: { at: [0, 0.32], wide: 1.6 },
  },
  'band-pull-apart': {
    view: { down: 16 },
    things: [
      {
        band: [
          { joint: 'gripL', plus: [0.05, 0, 0] },
          { joint: 'gripR', plus: [-0.05, 0, 0] },
        ],
      },
    ],
    poses: [turned(-8), turned(52)],
    feel: [
      { joint: 'shoulderL', plus: [0, 0, -0.02], r: 0.1 },
      { joint: 'shoulderR', plus: [0, 0, -0.02], r: 0.1 },
    ],
    arrows: [
      { joint: 'palmL', beside: [0.05, 0.11] },
      { joint: 'palmR', beside: [-0.05, 0.11] },
    ],
    frame: { at: [0, 1.12], wide: 1.6 },
  },
  'band-pull-in': {
    who: 'him',
    things: [...DOOR, { band: [[-0.68, 1.02, 0.17], { joint: 'gripR' }] }],
    view: { turn: 14, down: 18 },
    poses: [atDoor(34), atDoor(-64)],
    feel: [{ joint: 'shoulderR', plus: [0.02, -0.02, 0.06], r: 0.1 }],
    arrows: [{ joint: 'palmR', beside: [0, -0.12] }],
    frame: { at: [-0.2, 1.08], wide: 1.7 },
  },
  'cross-body-stretch': {
    view: { down: 10 },
    poses: [
      { ...stand(0), armL: { raise: 6, to: 60, bend: 10 }, armR: HANGING },
      across(85, -45, 0.02, [0.05, 1.195, 0.227]),
      across(88, -62, 0.03, [-0.003, 1.195, 0.19]),
    ],
    feel: [{ joint: 'shoulderL', plus: [0.01, 0, 0], r: 0.1 }],
    arrows: [
      {
        way: [
          [-0.14, 1.38, 0.1],
          [-0.36, 1.38, 0.1],
        ],
      },
    ],
    frame: { at: [0, 1.18], wide: 1.5 },
  },
  'towel-behind-back': {
    who: 'him',
    things: [
      {
        towel: [
          { joint: 'gripR', plus: [0.06, 0.1, 0] },
          { joint: 'gripR' },
          { joint: 'gripL' },
          { joint: 'gripL', plus: [0.01, -0.16, 0] },
        ],
      },
    ],
    view: { down: 8 },
    poses: [
      behindBack(
        [
          [0.09, 1.36, 0.12],
          [0.5, 1, -0.2],
        ],
        [
          [-0.07, 0.97, 0.13],
          [-1, 0, 0.3],
        ],
      ),
      behindBack(
        [
          [0.14, 1.52, 0.15],
          [1, 0.6, -0.2],
        ],
        [
          [-0.05, 1.11, 0.135],
          [-1, -0.2, 0.3],
        ],
      ),
    ],
    feel: [{ joint: 'shoulderL', r: 0.1 }],
    arrows: [
      { joint: 'palmL', beside: [0.16, 0.02] },
      { joint: 'palmR', beside: [0.2, 0.04] },
    ],
    frame: { at: [0, 1.2], wide: 1.5 },
  },
  'sleeper-stretch': {
    things: [
      MAT,
      {
        roll: [
          [-0.7, 0.09, -0.06],
          [-0.5, 0.09, -0.06],
        ],
        r: 0.062,
        near: -0.3,
      },
    ],
    view: { turn: -12, down: 18 },
    poses: [pushed(0), pushed(27), pushed(54)],
    feel: [{ joint: 'shoulderR', r: 0.1 }],
    arrows: [{ joint: 'palmR', beside: [0.09, 0.11], from: 0.2 }],
    frame: { at: [-0.2, 0.3], wide: 1.36 },
  },
  'arm-side-raise': {
    who: 'him',
    view: { down: 8 },
    poses: [
      { ...stand(0), ...both({ raise: 8, to: 90, bend: 4 }) },
      { ...stand(0), ...both({ raise: 88, to: 90, bend: 4 }) },
    ],
    feel: [
      { joint: 'shoulderL', plus: [0.02, 0.02, 0], r: 0.1 },
      { joint: 'shoulderR', plus: [-0.02, 0.02, 0], r: 0.1 },
    ],
    arrows: [
      { joint: 'wristL', beside: [0.1, -0.05], from: 0.2, to: 0.85 },
      { joint: 'wristR', beside: [-0.1, -0.05], from: 0.2, to: 0.85 },
    ],
    frame: { at: [0, 0.98], wide: 2.05 },
  },
  'wall-push-up': {
    things: [wall(0.7)],
    view: { turn: 8, down: 8 },
    poses: [leaning(8, 0.118, 0.906), leaning(22, 0.318, 0.852)],
    feel: [
      { joint: 'chest', plus: [0.08, 0.02, 0.06], r: 0.1 },
      { joint: 'shoulderR', to: 'elbowR', part: 0.6, plus: [-0.02, 0, 0.03], r: 0.08 },
    ],
    arrows: [{ joint: 'head', beside: [0, 0.22] }],
    frame: { at: [0.18, 0.845], wide: 2.38 },
  },
};
