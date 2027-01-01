import { cos, sin, type V } from '../math.ts';
import type { Bones, Pose } from '../pose.ts';
import type { Scene } from '../scene.ts';
import type { Thing } from '../things.ts';
import { CHAIR, SIT, stand } from './basics.ts';

const all = (bones: Bones) => [bones, bones, bones, bones];

/** The near arm at the side, the elbow bent by so many degrees, the palm to the front. */
const bent = (bend: number, wrist = 0, fist = 0.12): Pose => ({
  ...stand(90),
  armR: { raise: 4, to: 20, bend, palm: 90, wrist: [wrist], fist },
});

/** The elbow at the side, the forearm ahead, the thumb in (-90, palm down) or out (90, palm up). */
const rolled = (palm: number): Pose => ({
  ...stand(90),
  armR: { raise: 4, to: 20, bend: 88, turn: 4, palm, fist: 0 },
  armL: { raise: 22, to: 165, bend: 15 },
});

/** The same with a bottle in the hand, for somebody who looks half to the viewer. */
const curl = (bend: number): Pose => ({
  ...stand(35),
  armR: { raise: 4, to: 30, bend, palm: 90, fist: 0.8 },
  armL: { raise: 6, to: 60, bend: 10 },
});

/** The upper arm beside the head, held there by the other hand. */
const overHead = (bend: number): Pose => ({
  ...SIT,
  armR: { raise: 170, to: 8, bend, turn: -14, palm: 0, fist: 0.8 },
  armL: {
    hand: [0.065, 1.195, 0.065],
    elbow: [1, 1, -0.4],
    along: [-0.1, 0.05, 1],
    thumb: [0, 1, 0],
    fingers: { bend: all([42, 42, 25]), thumb: [0.082, 0.012, 0.055] },
  },
});

/** A small table over the knees. Its front is drawn again, because it covers the near leg. */
const TABLE: Thing[] = [
  { table: [0.2, 0, 0], size: [0.32, 0.68, 0.66] },
  { box: [0.2, 0.635, 0.325], size: [0.32, 0.045, 0.01], near: 0.1 },
  { box: [0.065, 0, 0.3], size: [0.05, 0.635, 0.05], near: 0.1 },
  { box: [0.335, 0, 0.3], size: [0.05, 0.635, 0.05], near: 0.1 },
];

/** The forearm on the table, the hand with the bottle over its edge, bent down (+) or up (-). */
const overEdge = (wrist: number, help: V): Pose => ({
  ...SIT,
  back: [8],
  chest: [4, 0, -10],
  neck: [14, 0, -6],
  armR: {
    hand: [0.385, 0.712, 0.13],
    elbow: [-0.2, -1, 0.2],
    thumb: [0, 0, -1],
    wrist: [wrist],
    fist: 0.8,
  },
  armL: { hand: help, elbow: [-0.3, -1, -0.4], along: [0.2, 0.1, 1], thumb: [1, 0, 0], fist: 0.3 },
});

/** A towel in front of the belly. One fist turns forward over it, the other one back under it. */
const twisted = (by: number): Pose => {
  const fist = (side: 1 | -1): Pose['armL'] => {
    const [s, c] = [sin(side * by), cos(side * by)];
    // The middle of the fist stays on the towel, the wrist goes around it.
    const hand: V = [side * 0.12, 1.06 + 0.085 * s + 0.034 * c, 0.3 - 0.085 * c + 0.034 * s];
    return {
      hand,
      along: [0, -s, c],
      thumb: [-side, 0, 0],
      elbow: [side * 0.7, -1, -0.3],
      fist: 0.85,
    };
  };
  return { ...stand(0), armL: fist(1), armR: fist(-1) };
};

export const scenes: Record<string, Scene> = {
  'elbow-bend': {
    view: { turn: 16, down: 8 },
    poses: [bent(6), bent(143, 42, 0.3)],
    feel: [{ joint: 'elbowR', r: 0.08 }],
    arrows: [{ joint: 'palmR', beside: [0.12, 0], from: 0.1, to: 0.85 }],
    frame: { at: [0.06, 1.14], wide: 1.5 },
  },
  'palm-up-down': {
    who: 'him',
    view: { turn: 36, down: 32 },
    poses: [rolled(-88), rolled(88)],
    feel: [{ joint: 'elbowR', to: 'wristR', part: 0.35, r: 0.055 }],
    arrows: [
      {
        way: [
          { joint: 'wristR', plus: [0.02, 0.02, -0.1] },
          { joint: 'wristR', plus: [0.02, 0.12, 0] },
          { joint: 'wristR', plus: [0.02, 0.02, 0.1] },
        ],
      },
    ],
    frame: { at: [0.07, 0.82], wide: 0.76 },
  },
  'biceps-curl': {
    things: [{ bottle: 'R' }],
    view: { down: 8 },
    poses: [curl(6), curl(138)],
    feel: [{ joint: 'shoulderR', to: 'elbowR', part: 0.62, plus: [0.02, 0, 0.04], r: 0.09 }],
    arrows: [
      {
        way: [
          [-0.26, 0.84, 0],
          [-0.38, 1.04, 0],
          [-0.27, 1.26, 0],
        ],
      },
    ],
    frame: { at: [0, 1.14], wide: 1.5 },
  },
  'arm-over-head': {
    who: 'him',
    things: [CHAIR, { bottle: 'R' }],
    // From behind, where the bottle is.
    view: { turn: -38, down: 10 },
    poses: [overHead(125), overHead(6)],
    feel: [{ joint: 'shoulderR', to: 'elbowR', part: 0.55, plus: [-0.03, 0, 0.03], r: 0.08 }],
    arrows: [{ joint: 'gripR', beside: [-0.12, 0.02] }],
    frame: { at: [0, 1.08], wide: 1.66 },
  },
  'slow-wrist-lower': {
    things: [CHAIR, ...TABLE, { bottle: 'R' }],
    view: { turn: 14, down: 16 },
    moves: 'slow',
    poses: [
      overEdge(-55, [0.44, 0.71, 0.03]),
      overEdge(-18, [0.36, 0.72, -0.12]),
      overEdge(18, [0.28, 0.71, -0.15]),
      overEdge(52, [0.28, 0.71, -0.15]),
    ],
    feel: [{ joint: 'elbowR', to: 'wristR', part: 0.35, plus: [0, 0.03, 0], r: 0.06 }],
    arrows: [{ joint: 'gripR', beside: [0.12, 0], from: 0.05, to: 0.95 }],
    frame: { at: [0.16, 0.86], wide: 1.16 },
  },
  'towel-twist': {
    who: 'him',
    things: [
      {
        towel: [
          [-0.25, 1.06, 0.3],
          [0.25, 1.06, 0.3],
        ],
        wrung: true,
        width: 11,
      },
    ],
    view: { down: 16 },
    poses: [twisted(0), twisted(40)],
    feel: [
      { joint: 'elbowL', to: 'wristL', part: 0.4, r: 0.07 },
      { joint: 'elbowR', to: 'wristR', part: 0.4, r: 0.07 },
    ],
    arrows: [
      {
        way: [
          [0.3, 1.16, 0.3],
          [0.37, 1.06, 0.3],
          [0.3, 0.96, 0.3],
        ],
      },
      {
        way: [
          [-0.3, 0.96, 0.3],
          [-0.37, 1.06, 0.3],
          [-0.3, 1.16, 0.3],
        ],
      },
    ],
    frame: { at: [0, 1.13], wide: 1.26 },
  },
};
