import { touching } from '../hand.ts';
import { cos, sin, type V } from '../math.ts';
import type { Arm, Bones, Fingers, Pose } from '../pose.ts';
import type { Arrow, Scene } from '../scene.ts';
import type { Thing } from '../things.ts';
import { stand } from './basics.ts';

/** An arrow from one place to another one, or in a bow over the place between them. */
export const bow = (...way: [V, V] | [V, V, V]): Arrow => ({ way });

type More = Omit<Extract<Arm, { hand: unknown }>, 'hand'>;
const all = (bones: Bones) => [bones, bones, bones, bones];
const STRAIGHT = all([0, 0, 0]);

const CLOSE: Scene['frame'] = { at: [0, 1.275], wide: 0.36 };
/**
 * The right hand held up, turned by so many degrees: at 0 the palm looks at the viewer, at 90 the
 * thumb. Only the hand and its forearm are drawn, this body just puts them where the camera looks.
 */
const upright = (turn: number, more: More): Pose => ({
  hips: [0.16, 0.85, -0.35],
  armR: {
    hand: [0, 1.2, 0],
    elbow: [0, -1, 0],
    along: [0, 1, 0],
    thumb: [cos(turn), 0, sin(turn)],
    ...more,
  },
});
/** The same hand from its thumb side, all fingers bent in the same way. */
const fromSide = (bones: Bones): Pose =>
  upright(106, { fingers: { spread: 0.35, bend: all(bones), thumb: [0.055, 0.064, 0.024] } });

/** The fingers together, or spread. */
const spread = (wide: number, thumb: Fingers['thumb']): Pose =>
  upright(0, { fingers: { spread: wide, bend: STRAIGHT, thumb } });

/** The thumb on the tip of one finger, which makes a round O with it. */
const touch = (finger: 0 | 1 | 2 | 3): Pose => {
  const round: Bones = [40 + finger * 5, 42, 20];
  const bend = STRAIGHT.map((_, index): Bones => (index === finger ? round : [10, 12, 8]));
  return upright(-55, { fingers: { spread: 0.5, bend, thumb: touching(finger, round) } });
};

/** A ball between the fingers and the thumb. The shorter a finger is, the more it has to bend. */
const aroundBall = ([knuckle, middle, tip]: Bones, thumb: Fingers['thumb']): Pose => {
  const bend = [0, 0, 2, 7].map((more): Bones => [knuckle + more, middle + more / 2, tip]);
  return upright(98, { fingers: { spread: 0.5, bend, thumb } });
};

/** A table for one arm. Its top is the ground here, and the wrist is above its edge. */
const table = (to: 1 | -1): Thing => ({
  box: [-0.36 * to, -0.035, 0],
  size: [0.7, 0.035, 0.36],
  near: -2,
});
/** The right forearm lies on it and points to the right (1) or to the left (-1). */
const lying = (to: 1 | -1, more: More): Pose => ({
  hips: [0.158 - 0.33 * to, -0.059, 0],
  armR: { hand: [0, 0.028, 0], elbow: [-to, -1, 0], ...more },
});

/** From above: forearm and hand flat on the table, the hand turned to the thumb's side (+). */
const wiper = (side: number): Pose => ({
  hips: [-0.158, -0.059, 0.33],
  face: 180,
  armR: {
    hand: [0, 0.028, 0],
    elbow: [0, -1, 1],
    along: [0, 0.25, -1],
    thumb: [-1, 0, 0],
    wrist: [0, side],
    fingers: { spread: 0.4, bend: STRAIGHT, thumb: [0.085, 0.058, 0.004] },
  },
});

/** The palm on the table, the fingers lifted by so many degrees. */
const lifted = (up: number): Pose =>
  lying(-1, {
    along: [-1, 0, 0],
    thumb: [0, 0, 1],
    fingers: { spread: 0.45, bend: all([-up, -up / 6, -up / 9]), thumb: [0.1, 0.05, 0.006] },
  });

/**
 * Upright, seen from the right side. The right arm is stretched out: its place is further away than
 * it can reach, so the elbow stays straight.
 */
const reaching = (armR: More, armL: Arm): Pose => ({
  ...stand(90),
  // The trunk turns with the left hand, so that it reaches the right one.
  chest: [0, 0, -20],
  neck: [14, 0, 20],
  shoulderL: [0, 0.03],
  armR: { hand: [0.5, 1.28, -0.02], elbow: [0, -1, 0.4], ...armR },
  armL,
});
const REACHING: Scene['frame'] = { at: [0.28, 1.29], wide: 0.96 };
const flat = (thumb: Fingers['thumb']): Fingers => ({ spread: 0.3, bend: all([4, 6, 4]), thumb });
const AT_REST: Arm = {
  hand: [0.06, 0.86, -0.24],
  elbow: [-0.6, -0.6, -0.8],
  along: [0.15, -1, 0],
  thumb: [1, 0, 0.2],
};
/** The left hand comes from in front and presses the right one to the body. */
const pressing = (hand: V): Arm => ({
  hand,
  elbow: [-0.2, -1, -0.5],
  along: [0.02, 0.05, 1],
  thumb: [0, 1, 0],
  fingers: { spread: 0.3, bend: all([26, 20, 12]), thumb: [0.065, 0.052, 0.035] },
});

/** Palms together at this height, the elbows pointing down (-) or out. */
const palmsTogether = (high: number, ahead: number, elbow: number): Pose => {
  const arm = (side: 1 | -1): Arm => ({
    hand: [side * 0.024, high, ahead],
    elbow: [side, elbow, -0.1],
    along: [-side * 0.08, 1, 0],
    thumb: [0, 0, -1],
    fingers: { spread: 0.1, bend: STRAIGHT, thumb: [0.09, 0.05, 0.004] },
  });
  return { ...stand(0), armL: arm(1), armR: arm(-1) };
};

const PALM_DOWN = flat([0.09, 0.045, 0.01]);
const PALM_UP = flat([0.076, 0.074, -0.006]);

export const scenes: Record<string, Scene> = {
  'wrist-stretch-down': {
    view: { turn: 25, down: 13 },
    poses: [
      reaching({ thumb: [0, 0.4, -1], wrist: [0], fingers: PALM_DOWN }, AT_REST),
      reaching(
        { thumb: [0, 0, -1], wrist: [82], fingers: PALM_DOWN },
        pressing([0.505, 1.18, -0.095]),
      ),
    ],
    feel: [{ joint: 'elbowR', to: 'wristR', part: 0.4, plus: [0, 0.02, 0.02], r: 0.07 }],
    arrows: [bow([0.71, 1.27, 0], [0.72, 1.14, 0], [0.61, 1.04, 0])],
    frame: REACHING,
  },
  'wrist-stretch-up': {
    who: 'him',
    // From further in front, so that the palm can be seen.
    view: { turn: 38, down: 13 },
    poses: [
      reaching({ thumb: [0, -0.5, 1], wrist: [0], fingers: PALM_UP }, AT_REST),
      reaching(
        { thumb: [0, 0, 1], wrist: [-75], fingers: PALM_UP },
        pressing([0.55, 1.105, -0.095]),
      ),
    ],
    feel: [{ joint: 'elbowR', to: 'wristR', part: 0.4, plus: [0, 0.02, 0.02], r: 0.07 }],
    arrows: [bow([0.72, 1.27, 0], [0.75, 1.15, 0], [0.64, 1.04, 0])],
    frame: { at: [0.24, 1.25], wide: 0.96 },
  },
  'wrist-up-down': {
    only: ['armR'],
    moves: 'back',
    pace: 5000,
    view: { turn: -8, down: 14 },
    things: [table(-1)],
    poses: [
      lying(-1, { thumb: [0, 0, 1], wrist: [62] }),
      lying(-1, { thumb: [0, 0, 1], wrist: [-58] }),
    ],
    feel: [{ joint: 'wristR', r: 0.05 }],
    arrows: [{ around: [0, 0.03, 0], r: 0.205, start: 152, turn: 66, both: true }],
    frame: { at: [0.04, 0.05], wide: 0.58 },
  },
  'wrist-side': {
    who: 'him',
    only: ['handR'],
    moves: 'back',
    pace: 5000,
    view: { down: 78 },
    things: [{ box: [0, -0.035, 0.02], size: [0.44, 0.035, 0.44], near: -2 }],
    poses: [wiper(22), wiper(-32)],
    feel: [{ joint: 'wristR', r: 0.05 }],
    arrows: [{ around: [0, 0.028, 0], r: 0.195, start: 116, turn: -62, both: true }],
    frame: { at: [0, 0.055], wide: 0.5 },
  },
  'wrist-curl': {
    only: ['armR'],
    view: { turn: 14, down: 14 },
    things: [table(1), { bottle: 'R' }],
    poses: [
      lying(1, { thumb: [0, 0, 1], wrist: [-28], fist: 0.82 }),
      lying(1, { thumb: [0, 0, 1], wrist: [48], fist: 0.82 }),
    ],
    feel: [{ joint: 'elbowR', to: 'wristR', part: 0.4, plus: [0, 0.02, 0.02], r: 0.06 }],
    arrows: [{ around: [0, 0.03, 0], r: 0.17, start: -12, turn: 62 }],
    frame: { at: [-0.05, 0.06], wide: 0.56 },
  },
  'prayer-stretch': {
    who: 'him',
    view: { down: 6 },
    poses: [palmsTogether(1.15, 0.24, -1), palmsTogether(0.99, 0.19, 0.3)],
    feel: [
      { joint: 'wristL', plus: [0.04, 0, 0], r: 0.06 },
      { joint: 'wristR', plus: [-0.04, 0, 0], r: 0.06 },
    ],
    arrows: [bow([0.085, 1.27, 0.2], [0.085, 1.1, 0.2])],
    frame: { at: [0, 1.27], wide: 1 },
  },
  'make-a-fist': {
    only: ['handR'],
    poses: [upright(0, { fist: 0 }), upright(0, { fist: 1 })],
    arrows: [bow([-0.012, 1.375, 0], [-0.012, 1.318, 0])],
    frame: CLOSE,
  },
  'hook-fist': {
    who: 'him',
    only: ['handR'],
    poses: [fromSide([0, 0, 0]), fromSide([0, 98, 62])],
    arrows: [bow([-0.03, 1.375, 0], [-0.07, 1.36, 0], [-0.085, 1.32, 0])],
    frame: CLOSE,
  },
  'table-top-fingers': {
    only: ['handR'],
    poses: [fromSide([0, 0, 0]), fromSide([88, 0, 0])],
    feel: [{ joint: 'palmR', plus: [0, -0.018, 0], r: 0.038 }],
    arrows: [{ around: [0, 1.284, 0], r: 0.105, start: 108, turn: 58 }],
    frame: CLOSE,
  },
  'finger-spread': {
    who: 'him',
    only: ['handR'],
    poses: [spread(0, [0.1, 0.036, 0.004]), spread(1.6, [0.06, 0.092, 0])],
    feel: [{ joint: 'palmR', plus: [0, 0.012, 0], r: 0.045 }],
    arrows: [
      { around: [0, 1.25, 0], r: 0.155, start: 98, turn: 32 },
      { around: [0, 1.25, 0], r: 0.155, start: 72, turn: -32 },
    ],
    frame: { at: [0, 1.29], wide: 0.4 },
  },
  'thumb-touch': {
    only: ['handR'],
    moves: 'round',
    pace: 6000,
    poses: [touch(0), touch(1), touch(2), touch(3)],
    feel: [{ joint: 'wristR', plus: [0.018, 0.038, 0], r: 0.034 }],
    arrows: [{ around: [0, 1.25, 0], r: 0.15, start: 52, turn: 66 }],
    frame: { at: [0, 1.285], wide: 0.38 },
  },
  'ball-squeeze': {
    who: 'him',
    only: ['handR'],
    things: [
      {
        ball: { joint: 'gripR', plus: [-0.014, -0.003, -0.002] },
        r: 0.034,
        of: 'ball',
        near: 0.055,
        to: { r: 0.0315 },
      },
    ],
    poses: [
      aroundBall([24, 34, 24], [0.07, 0.04, 0.086]),
      aroundBall([42, 50, 40], [0.082, 0.016, 0.082]),
    ],
    feel: [{ joint: 'wristR', to: 'elbowR', part: 0.25, r: 0.04 }],
    arrows: [bow([-0.1, 1.385, 0], [-0.075, 1.345, 0]), bow([-0.145, 1.205, 0], [-0.105, 1.23, 0])],
    frame: { at: [-0.02, 1.265], wide: 0.36 },
  },
  'finger-lift': {
    only: ['handR'],
    view: { turn: -10, down: 16 },
    things: [{ box: [-0.04, -0.035, 0], size: [0.6, 0.035, 0.3], near: -2 }],
    poses: [lifted(0), lifted(40)],
    feel: [{ joint: 'wristR', to: 'elbowR', part: 0.35, plus: [0, 0.02, 0], r: 0.045 }],
    arrows: [{ around: [-0.084, 0.03, 0], r: 0.115, start: 174, turn: -44 }],
    frame: { at: [-0.05, 0.04], wide: 0.38 },
  },
};
