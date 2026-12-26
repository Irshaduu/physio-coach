import { add, cos, go, mul, sin, type V } from '../math.ts';
import type { Arm, Leg, Place, Pose } from '../pose.ts';
import type { Scene } from '../scene.ts';
import { BODY } from '../skeleton.ts';
import type { Thing } from '../things.ts';
import { CHAIR, CHAIR_FRONT, MAT, MAT_TOP, ON_BACK, SIT, SIT_FRONT, stand } from './basics.ts';
import { CHAIR_AHEAD, HOLDING } from './hip.ts';

/** On the back, both feet up to the shin (+) or pointed away (-). */
const pumping = (foot: number): Pose => ({
  ...ON_BACK,
  legL: { raise: -1.5, foot },
  legR: { raise: -1.5, foot },
});

/** On a chair, one foot in the air. It points up (+) or down and out (+) or in. The ankle stays. */
const circling = (up: number, out: number): Pose => {
  const ankle: V = [0.55, 0.22, 0.1];
  const level: V = [cos(out), 0, sin(out)];
  const along = add(mul(level, cos(up)), [0, sin(up), 0]);
  const top = add(mul(level, -sin(up)), [0, cos(up), 0]);
  const under = go(ankle, [level, BODY.heel], [along, -BODY.heel], [top, -BODY.ankle]);
  return {
    ...SIT,
    legL: { stand: [0.24, 0, -0.1] },
    legR: { stand: under, out, toe: up, knee: [1, 0.6, 0] },
  };
};

/** A wall in front of the feet, and both palms on it. */
const WALL: Thing = { box: [0.9, 0, -0.38], size: [0.8, 2.4, 1], of: 'wall', near: -2 };
const onWall = (side: 1 | -1): Arm => ({
  hand: [0.468, 1.2, side * 0.16],
  elbow: [-0.3, -1, side * 0.5],
  along: [0, 1, 0],
  thumb: [0, 0, -side],
  fist: 0,
});
/** The left foot in front, the right one so far behind. */
const atWall = (hips: V, tip: number, behind: number): Pose => ({
  hips,
  face: 90,
  tip,
  neck: [-tip / 2],
  armL: onWall(-1),
  armR: onWall(1),
  legL: { stand: [0.2, 0, -0.09], out: 0 },
  legR: { stand: [-behind, 0, 0.09], out: 0 },
});

/** On the mat, the right leg straight, the left one bent, both hands in front of the belly. */
const longSitting = (ahead: number, foot: number): Pose => {
  const arm = (side: 1 | -1): Arm => ({
    hand: [ahead, 0.37, side * 0.12],
    elbow: [-0.8, -0.5, side * 0.6],
    thumb: [0, 1, -side * 0.4],
    fist: 0.85,
  });
  return {
    hips: [0, MAT_TOP + 0.11, 0],
    face: 90,
    armL: arm(-1),
    armR: arm(1),
    legL: { stand: [0.34, MAT_TOP, -0.13], knee: [0.2, 1, -0.2] },
    legR: { raise: 90, foot },
  };
};
/** The two edges of the ball of the straight foot, where a towel or a band goes around it. */
const NEAR_EDGE: Place = { joint: 'ballR', plus: [0.024, 0.01, 0.034] };
const FAR_EDGE: Place = { joint: 'ballR', plus: [0.024, 0.01, -0.034] };
/** From one hand around the ball of the foot to the other hand. */
const around = (more: { of?: 'cloth'; width: number }): Thing[] => [
  { band: [{ joint: 'gripL' }, FAR_EDGE], near: -0.1, ...more },
  { band: [{ joint: 'gripR' }, NEAR_EDGE], near: -0.05, ...more },
  { band: [FAR_EDGE, NEAR_EDGE], near: 0.1, ...more },
];
/** The end of the towel that hangs down from a hand. */
const end = (joint: 'gripL' | 'gripR', near: number): Thing => ({
  towel: [
    { joint, plus: [0.03, -0.16, 0] },
    { joint, plus: [0, -0.03, 0] },
  ],
  near,
});
const ON_MAT: Scene['frame'] = { at: [0.32, 0.42], wide: 1.55 };

/** Both heels lifted (+) or lowered (-) over the balls of the feet, on a floor of this height. */
const heels = (lift: number, floor = 0): Pose => ({
  // The ankles go up and to the front on their way, and the hips with them.
  hips: [
    BODY.ball * (1 - cos(lift)) + BODY.ankle * sin(lift) + 0.004,
    floor + 0.848 + BODY.ball * sin(lift) + BODY.ankle * cos(lift),
    0,
  ],
  legL: { stand: [0, floor, -0.09], heel: lift },
  legR: { stand: [0, floor, 0.09], heel: lift },
});
const HIPS_DOWN: Scene['frame'] = { at: [0.14, 0.5], wide: 1.6 };

const STEP = 0.18;
/** A rail beside the step, and the left hand on it. */
const RAIL: Thing[] = [
  {
    roll: [
      [-0.5, 1.05, -0.34],
      [0.9, 1.05, -0.34],
    ],
    r: 0.02,
    of: 'steel',
  },
  {
    roll: [
      [-0.4, 0, -0.34],
      [-0.4, 1.04, -0.34],
    ],
    r: 0.014,
    of: 'steel',
  },
  {
    roll: [
      [0.8, 0, -0.34],
      [0.8, 1.04, -0.34],
    ],
    r: 0.014,
    of: 'steel',
  },
];
const onStep = (lift: number): Pose => ({
  ...stand(90),
  ...heels(lift, STEP),
  armL: {
    hand: [0.24, 1.09, -0.32],
    elbow: [-1, -1, -0.3],
    along: [1, -0.1, 0],
    thumb: [0, 0, 1],
    fist: 0.8,
  },
});

/** On a chair, from the lap down. */
const LAP_DOWN: Scene['frame'] = { at: [0.2, 0.29], wide: 1 };
/** The other foot stands further back, out of the way. */
const FOOT_BACK: Leg = { stand: [0.2, 0, -0.1] };

/** A towel on the floor under the foot, with folds this high in front of the toes, up to its end. */
const flat = (high: number, to: number): V[] => [
  [0.27, 0, 0.1],
  [0.45, 0, 0.1],
  ...[0, 1, 2, 3, 4, 5].map((part): V => {
    const x = 0.535 + part * 0.021 * (high ? 1 : 1.6);
    return [x, part % 2 ? -high / 3 : high, 0.1];
  }),
  [to - 0.03, 0, 0.1],
  [to, 0, 0.1],
];
/** The line of a fold. As long as the towel is flat, it hides under the toes. */
const fold = (x: number): Thing => ({
  band: [
    [0.545, 0.022, 0.1],
    [0.545, 0.018, 0.1],
  ],
  of: 'cloth',
  width: 0.01,
  near: -0.9,
  to: {
    band: [
      [x + 0.004, 0.024, 0.1],
      [x - 0.006, -0.018, 0.1],
    ],
  },
});

/** On a chair, one foot over the other knee, the hand of the same side on its toes. */
const crossed = (lean: number, foot: number, toes: number, hand: V): Pose => ({
  ...SIT_FRONT,
  back: [lean],
  chest: [lean / 2],
  neck: [4],
  legR: { ankle: [0.15, 0.645, 0.29], knee: [-1, 0.9, 0.35], foot, toes },
  armR: {
    hand: { joint: 'toeR', plus: hand },
    elbow: [-1, -0.2, 0],
    along: [0.65, -0.7, 0.25],
    thumb: [0.2, 0.3, -1],
    fist: 0.55,
  },
  armL: { hand: [0.24, 0.5, 0.02], elbow: [1, 0.2, -1], along: [0, -1, 0.3], thumb: [0, 0.3, 1] },
});

export const scenes: Record<string, Scene> = {
  'ankle-pump': {
    moves: 'back',
    pace: 3000,
    things: [MAT],
    view: { turn: 16, down: 14 },
    poses: [pumping(20), pumping(-45)],
    feel: [{ joint: 'kneeR', to: 'ankleR', part: 0.35, plus: [0, 0, 0.03], r: 0.09 }],
    arrows: [{ joint: 'toeR', beside: [0.07, 0.04], both: true }],
    frame: { at: [0.64, 0.12], wide: 1 },
  },
  'ankle-circles': {
    who: 'him',
    moves: 'round',
    pace: 5000,
    things: [CHAIR],
    view: { turn: 40, down: 12 },
    poses: [circling(24, 6), circling(-6, 32), circling(-36, 6), circling(-6, -20)],
    arrows: [
      { around: { joint: 'toeR', plus: [0.07, -0.085, 0] }, r: 0.085, start: 128, turn: 290 },
    ],
    frame: { at: [0.18, 0.25], wide: 1 },
  },
  'calf-stretch': {
    things: [WALL],
    view: { turn: 8, down: 8 },
    poses: [atWall([-0.1, 0.85, 0], 6, 0.42), atWall([0, 0.804, 0], 20, 0.42)],
    feel: [{ joint: 'kneeR', to: 'ankleR', part: 0.35, plus: [-0.04, 0, 0.03], r: 0.11 }],
    arrows: [
      {
        way: [
          [-0.42, 1.04, 0.1],
          [-0.18, 1.0, 0.1],
        ],
      },
    ],
    frame: { at: [0, 0.82], wide: 2.4 },
  },
  'calf-stretch-bent': {
    who: 'him',
    things: [WALL],
    view: { turn: 8, down: 8 },
    poses: [atWall([0, 0.9, 0], 4, 0.16), atWall([0.02, 0.79, 0], 10, 0.16)],
    feel: [{ joint: 'kneeR', to: 'ankleR', part: 0.78, plus: [-0.03, 0, 0.03], r: 0.1 }],
    arrows: [
      {
        way: [
          [-0.28, 1.02, 0.1],
          [-0.28, 0.8, 0.1],
        ],
      },
    ],
    frame: { at: [0, 0.82], wide: 2.4 },
  },
  'towel-calf-stretch': {
    things: [MAT, end('gripL', -0.1), end('gripR', -0.05), ...around({ of: 'cloth', width: 12 })],
    view: { turn: 16, down: 12 },
    poses: [longSitting(0.36, -14), longSitting(0.24, 16)],
    feel: [{ joint: 'kneeR', to: 'ankleR', part: 0.35, plus: [0, -0.02, 0.03], r: 0.1 }],
    arrows: [
      {
        way: [
          [0.56, 0.52, 0.1],
          [0.34, 0.54, 0.1],
        ],
      },
    ],
    frame: ON_MAT,
  },
  'heel-raise': {
    who: 'him',
    things: [CHAIR_AHEAD],
    view: { turn: 14, down: 9 },
    poses: [
      { ...HOLDING, ...heels(0) },
      { ...HOLDING, ...heels(19) },
      { ...HOLDING, ...heels(38) },
    ],
    feel: [{ joint: 'kneeR', to: 'ankleR', part: 0.35, plus: [-0.04, 0, 0.03], r: 0.1 }],
    arrows: [
      {
        way: [
          [-0.17, 0.02, 0.09],
          [-0.16, 0.1, 0.09],
          [-0.1, 0.18, 0.09],
        ],
      },
    ],
    frame: HIPS_DOWN,
  },
  'heel-drop': {
    moves: 'slow',
    things: [{ box: [0.27, 0, 0], size: [0.4, STEP, 0.5] }, ...RAIL],
    view: { turn: 14, down: 9 },
    // The one in the middle keeps the knees straight on the way.
    poses: [onStep(36), onStep(7), onStep(-22)],
    feel: [{ joint: 'kneeR', to: 'ankleR', part: 0.35, plus: [-0.04, 0, 0.03], r: 0.1 }],
    arrows: [
      {
        way: [
          [-0.11, 0.36, 0.09],
          [-0.17, 0.25, 0.09],
          [-0.16, 0.13, 0.09],
        ],
      },
    ],
    frame: { at: [0.1, 0.54], wide: 1.7 },
  },
  'toe-raise': {
    who: 'him',
    things: [CHAIR],
    view: { turn: 18, down: 10 },
    poses: [
      SIT,
      {
        ...SIT,
        legL: { stand: [0.37, 0, -0.1], toe: 28 },
        legR: { stand: [0.37, 0, 0.1], toe: 28 },
      },
    ],
    feel: [{ joint: 'kneeR', to: 'ankleR', part: 0.4, plus: [0.03, 0, 0.03], r: 0.09 }],
    arrows: [{ joint: 'toeR', beside: [0.09, 0.02], from: 0, to: 1 }],
    frame: LAP_DOWN,
  },
  'towel-curl': {
    things: [
      CHAIR,
      { towel: flat(0, 0.72), width: 15, near: -1, to: { towel: flat(0.036, 0.66) } },
      ...[0.556, 0.598, 0.64].map(fold),
    ],
    view: { turn: 12, down: 16 },
    poses: [
      { ...SIT, legL: FOOT_BACK },
      { ...SIT, legL: FOOT_BACK, legR: { stand: [0.37, 0, 0.1], toe: 9, toes: -58 } },
    ],
    feel: [{ joint: 'heelR', to: 'ballR', part: 0.55, plus: [0, -0.01, 0], r: 0.05 }],
    arrows: [
      {
        way: [
          [0.75, 0.12, 0.1],
          [0.61, 0.12, 0.1],
        ],
      },
    ],
    frame: { at: [0.4, 0.12], wide: 0.7 },
  },
  'foot-roll': {
    who: 'him',
    moves: 'back',
    pace: 5000,
    things: [
      CHAIR,
      { ball: [0.485, 0.033, 0.1], r: 0.033, near: -0.05, to: { ball: [0.385, 0.033, 0.1] } },
    ],
    view: { turn: 12, down: 10 },
    poses: [
      { ...SIT, legL: FOOT_BACK, legR: { stand: [0.5, 0.07, 0.1], toe: -8 } },
      { ...SIT, legL: FOOT_BACK, legR: { stand: [0.28, 0.045, 0.1], toe: 8 } },
    ],
    feel: [{ joint: 'heelR', to: 'ballR', part: 0.5, plus: [0, -0.01, 0], r: 0.06 }],
    arrows: [
      {
        way: [
          [0.36, -0.03, 0.2],
          [0.62, -0.03, 0.2],
        ],
        both: true,
      },
    ],
    frame: { at: [0.34, 0.2], wide: 0.86 },
  },
  'sole-stretch': {
    things: [CHAIR_FRONT],
    view: { turn: -42, down: 17 },
    poses: [crossed(12, -24, 0, [-0.03, 0.08, 0]), crossed(15, 20, 50, [-0.03, 0.085, 0.005])],
    feel: [{ joint: 'heelR', to: 'ballR', part: 0.2, plus: [0.02, -0.01, 0], r: 0.06 }],
    arrows: [{ joint: 'toeR', beside: [0.07, 0] }],
    frame: { at: [0.12, 0.73], wide: 1.32 },
  },
  'band-foot-push': {
    who: 'him',
    things: [MAT, ...around({ width: 8 })],
    view: { turn: 16, down: 12 },
    poses: [longSitting(0.22, 14), longSitting(0.22, -34)],
    feel: [{ joint: 'kneeR', to: 'ankleR', part: 0.35, plus: [0, -0.02, 0.03], r: 0.1 }],
    arrows: [{ joint: 'toeR', beside: [0.09, 0.05], from: 0, to: 1 }],
    frame: ON_MAT,
  },
};
