import type { Scene } from '../scene.ts';
import { CHAIR, CHAIR_FRONT, SIT, SIT_FRONT } from './basics.ts';

/** Head and shoulders of somebody who sits. */
const CLOSE: Scene['frame'] = { at: [0, 0.98], wide: 1.02 };

export const scenes: Record<string, Scene> = {
  'chin-tuck': {
    who: 'him',
    things: [CHAIR],
    view: { turn: 12, down: 6 },
    // The head slides back and stays level: the neck leans back, the head as much to the front.
    poses: [
      { ...SIT, neck: [26], head: [-26] },
      { ...SIT, neck: [-44], head: [44] },
    ],
    feel: [{ joint: 'neck', to: 'head', part: 0.3, plus: [-0.05, 0, 0.03], r: 0.06 }],
    arrows: [
      {
        way: [
          [0.33, 1.08, 0],
          [0.18, 1.08, 0],
        ],
      },
    ],
    frame: CLOSE,
  },
  'neck-turn': {
    things: [CHAIR_FRONT],
    view: { down: 8 },
    poses: [SIT_FRONT, { ...SIT_FRONT, neck: [0, 0, 30], head: [0, 0, 35] }],
    feel: [{ joint: 'neck', plus: [-0.045, 0.05, 0.05], r: 0.055 }],
    arrows: [
      {
        way: [
          [-0.01, 0.968, 0.1],
          [0.13, 0.97, 0.1],
          [0.25, 1.05, 0],
        ],
      },
    ],
    frame: CLOSE,
  },
  'neck-side-bend': {
    who: 'him',
    things: [CHAIR_FRONT],
    view: { down: 8 },
    poses: [SIT_FRONT, { ...SIT_FRONT, neck: [0, 22], head: [0, 18] }],
    feel: [{ joint: 'neck', plus: [-0.05, 0.03, 0.04], r: 0.06 }],
    arrows: [
      {
        way: [
          [-0.03, 1.31, 0],
          [0.13, 1.28, 0],
          [0.25, 1.17, 0],
        ],
      },
    ],
    frame: CLOSE,
  },
  'neck-down-up': {
    things: [CHAIR],
    view: { turn: 14, down: 6 },
    moves: 'back',
    pace: 8000,
    poses: [
      { ...SIT, neck: [30], head: [28] },
      { ...SIT, neck: [-18], head: [-26] },
    ],
    feel: [
      { joint: 'neck', to: 'head', part: 0.3, plus: [-0.05, 0, 0.03], r: 0.055 },
      { joint: 'neck', plus: [0.045, 0.01, 0.03], r: 0.045 },
    ],
    arrows: [{ joint: 'head', beside: [0.2, 0], both: true }],
    frame: CLOSE,
  },
  'nose-to-armpit': {
    who: 'him',
    things: [CHAIR_FRONT],
    view: { turn: 17, down: 8 },
    // The hand goes from the thigh around the outside to the back of the head.
    poses: [
      {
        ...SIT_FRONT,
        armL: {
          hand: [0.137, 0.551, 0.244],
          elbow: [0.6, -0.4, -1],
          thumb: [-1, 0, 0],
          along: [-0.27, -0.44, 0.86],
        },
      },
      {
        ...SIT_FRONT,
        neck: [10, 0, 20],
        head: [14, 0, 25],
        armL: {
          hand: [0.42, 0.98, 0.14],
          elbow: [1, -0.3, -0.4],
          thumb: [-0.4, 0, -1],
          along: [0, 1, 0.3],
        },
      },
      {
        ...SIT_FRONT,
        neck: [18, 0, 20],
        head: [30, 0, 25],
        armL: {
          hand: [0.07, 1.235, 0.05],
          elbow: [1, 0.2, 0],
          thumb: [0.1, 0, -1],
          along: [-0.97, -0.2, -0.2],
        },
      },
    ],
    feel: [{ joint: 'neck', plus: [-0.09, 0, -0.03], r: 0.065 }],
    arrows: [
      {
        way: [
          [0.1, 0.945, 0.2],
          [0.19, 0.83, 0.1],
        ],
      },
    ],
    frame: CLOSE,
  },
  'neck-press': {
    things: [CHAIR],
    view: { turn: 30, down: 6 },
    // The far hand, so that the face stays free. It comes to the forehead from in front.
    poses: [
      {
        ...SIT,
        armL: {
          hand: [0.244, 0.55, -0.116],
          elbow: [-1, -0.4, -0.5],
          thumb: [0, 0, 1],
          along: [0.86, -0.43, 0.27],
        },
      },
      {
        ...SIT,
        armL: {
          hand: [0.25, 1.06, -0.06],
          elbow: [0.4, -1, -0.4],
          thumb: [0, 0, -1],
          along: [-0.1, 1, 0],
        },
      },
      {
        ...SIT,
        armL: {
          hand: [0.112, 1.14, -0.02],
          elbow: [1, 0, -0.2],
          thumb: [0, 0, -1],
          along: [-0.35, 0.94, 0],
        },
      },
    ],
    feel: [{ joint: 'neck', plus: [0.05, 0.03, 0.03], r: 0.05 }],
    // Head and hand press against each other.
    arrows: [
      {
        way: [
          [0.36, 1.22, 0],
          [0.2, 1.21, 0],
        ],
      },
      {
        way: [
          [-0.16, 1.21, 0],
          [-0.02, 1.21, 0],
        ],
      },
    ],
    frame: CLOSE,
  },
};
