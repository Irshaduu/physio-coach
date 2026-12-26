/** What many scenes have in common: how people stand, sit and lie, and what is under them. */
import { cos, sin, type V } from '../math.ts';
import type { Leg, Pose } from '../pose.ts';
import type { Scene } from '../scene.ts';
import type { Thing } from '../things.ts';

/** The top of the mat, on which hands, feet and knees rest. */
export const MAT_TOP = 0.03;
export const MAT: Thing = { box: [0.03, 0, 0], size: [2, MAT_TOP, 0.64], of: 'mat', near: -2 };

export const STANDING: Scene['frame'] = { at: [0, 0.84], wide: 2.4 };
export const SITTING: Scene['frame'] = { at: [0.12, 0.72], wide: 2.1 };
export const LYING: Scene['frame'] = { at: [0.03, 0.34], wide: 2.12 };

type Feet = {
  /** How far the feet are from the middle. */
  wide?: number;
  /** How far in front of the hips. */
  ahead?: number;
  /** How far each one is in front of that. */
  L?: number;
  R?: number;
};

/** Both feet flat on the floor, for somebody who looks to this side. */
export function feet(face: number, { wide = 0.09, ahead = 0, L = 0, R = 0 }: Feet = {}) {
  const foot = (side: 1 | -1, more: number): Leg => ({
    stand: [
      side * wide * cos(face) + (ahead + more) * sin(face),
      0,
      -side * wide * sin(face) + (ahead + more) * cos(face),
    ],
  });
  return { legL: foot(1, L), legR: foot(-1, R) };
}

/** Upright, arms relaxed. `face`: 0 to the viewer, 90 to the right. */
export const stand = (face = 0, more: Feet = {}): Pose => ({
  hips: [0, 0.914, 0],
  face,
  ...feet(face, more),
});

export const SEAT = 0.45;
export const CHAIR: Thing = { chair: [-0.03, 0, 0], turned: 90 };
/** On a chair, looking to the right, hands on the thighs. */
export const SIT: Pose = {
  hips: [-0.04, SEAT + 0.105, 0],
  face: 90,
  legL: { stand: [0.37, 0, -0.1] },
  legR: { stand: [0.37, 0, 0.1] },
  armL: {
    hand: { joint: 'kneeL', plus: [-0.13, 0.085, 0.01] },
    elbow: [-1, -0.4, -0.5],
    thumb: [0, 0, 1],
  },
  armR: {
    hand: { joint: 'kneeR', plus: [-0.13, 0.085, -0.01] },
    elbow: [-1, -0.4, 0.5],
    thumb: [0, 0, -1],
  },
};
/** The same from the front. */
export const CHAIR_FRONT: Thing = { chair: [0, 0, -0.03] };
export const SIT_FRONT: Pose = {
  hips: [0, SEAT + 0.105, -0.04],
  legL: { stand: [0.11, 0, 0.37] },
  legR: { stand: [-0.11, 0, 0.37] },
  armL: {
    hand: { joint: 'kneeL', plus: [0.01, 0.085, -0.13] },
    elbow: [0.6, -0.4, -1],
    thumb: [-1, 0, 0],
  },
  armR: {
    hand: { joint: 'kneeR', plus: [-0.01, 0.085, -0.13] },
    elbow: [-0.6, -0.4, -1],
    thumb: [1, 0, 0],
  },
};

const HIGH = MAT_TOP + 0.1;
const beside = (side: 1 | -1): V => [0.05, MAT_TOP + 0.035, side * 0.26];
/** On the back on the mat, head to the left, legs straight, arms beside the body. */
export const ON_BACK: Pose = {
  hips: [0, HIGH, 0],
  face: 90,
  tip: -90,
  armL: { hand: beside(-1), elbow: [0, -0.2, -1], thumb: [0.2, 1, 0] },
  armR: { hand: beside(1), elbow: [0, -0.2, 1], thumb: [0.2, 1, 0] },
  legL: { raise: 0 },
  legR: { raise: 0 },
};
/** A foot on the mat with the knee bent, for somebody on their back. L is the far leg. */
export const bentLeg = (side: 'L' | 'R', x = 0.42): Leg => ({
  stand: [x, MAT_TOP, side === 'L' ? -0.095 : 0.095],
});
/** The same with both knees bent. */
export const KNEES_BENT: Pose = { ...ON_BACK, legL: bentLeg('L'), legR: bentLeg('R') };

/** On the front, head to the left, forehead on the hands. L is the near side. */
export const ON_FRONT: Pose = {
  hips: [0.05, HIGH, 0],
  face: -90,
  tip: 90,
  neck: [-8],
  armL: { hand: [-0.72, MAT_TOP + 0.03, 0.05], elbow: [-0.5, 0, 1], thumb: [1, 0, 0] },
  armR: { hand: [-0.72, MAT_TOP + 0.03, -0.05], elbow: [-0.5, 0, -1], thumb: [1, 0, 0] },
  legL: { raise: 0, foot: -75 },
  legR: { raise: 0, foot: -75 },
};

/** On the right side, looking at the viewer, head to the left on the lower arm, knees bent. */
export const ON_SIDE: Pose = {
  hips: [0, MAT_TOP + 0.16, 0],
  roll: -90,
  back: [0, 6],
  neck: [0, 2],
  armR: { raise: 165, bend: 120 },
  armL: { raise: 50, bend: 70, turn: -40 },
  legR: { ankle: [0.42, 0.075, 0.02], knee: [0.2, -0.05, 1] },
  legL: { ankle: [0.42, 0.155, 0.03], knee: [0.2, 0, 1] },
};

/** On hands and knees, looking to the right: hands under the shoulders. L is the far side. */
export const ON_FOURS: Pose = {
  hips: [-0.319, 0.511, 0],
  face: 90,
  tip: 80,
  neck: [-12],
  // The fingers are straight and lie on the mat.
  armL: {
    hand: [0.04, MAT_TOP + 0.03, -0.165],
    elbow: [-1, 0, -0.3],
    along: [1, -0.13, 0],
    thumb: [0, 0, 1],
    fist: -0.05,
  },
  armR: {
    hand: [0.04, MAT_TOP + 0.03, 0.165],
    elbow: [-1, 0, 0.3],
    along: [1, -0.13, 0],
    thumb: [0, 0, -1],
    fist: -0.05,
  },
  legL: { ankle: [-0.748, MAT_TOP + 0.04, -0.1], knee: [0.6, -1, 0], foot: -76 },
  legR: { ankle: [-0.748, MAT_TOP + 0.04, 0.1], knee: [0.6, -1, 0], foot: -76 },
};
