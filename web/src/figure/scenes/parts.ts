import type { View } from '../camera.ts';
import type { Pose } from '../pose.ts';
import type { Feel, Scene } from '../scene.ts';

/** The coach, standing and seen from the front, with room around the arms. */
export const BODY: Pose = {
  hips: [0, 0.914, 0],
  legL: { stand: [0.115, 0, 0], out: 12 },
  legR: { stand: [-0.115, 0, 0], out: 12 },
  armL: { raise: 17, to: 80, bend: 10, palm: 40 },
  armR: { raise: 17, to: 80, bend: 10, palm: 40 },
};

const both = (
  joint: 'shoulder' | 'elbow' | 'palm' | 'hip' | 'knee' | 'ankle',
  r: number,
): Feel[] => [
  { joint: `${joint}L`, r },
  { joint: `${joint}R`, r },
];

/** Where a part of the body glows when it is chosen. */
export const SPOTS: Record<string, Feel[]> = {
  neck: [{ joint: 'neck', plus: [0, 0.03, 0], r: 0.13 }],
  shoulder: both('shoulder', 0.13),
  elbow: both('elbow', 0.12),
  hand: both('palm', 0.13),
  'upper-back': [{ joint: 'chest', plus: [0, 0.06, 0], r: 0.19 }],
  'lower-back': [{ joint: 'waist', r: 0.17 }],
  hip: both('hip', 0.14),
  knee: both('knee', 0.14),
  foot: both('ankle', 0.13),
  balance: [{ joint: 'waist', plus: [0, 0.05, 0], r: 0.26 }],
};

const near = (part: string, high: number, wide: number, view: View = { down: 3 }): Scene => ({
  poses: [BODY],
  feel: SPOTS[part],
  view,
  frame: { at: [0, high], wide },
});

/** The picture of somebody's own exercise while it has no photo: its part of the body. */
export const scenes: Record<string, Scene> = {
  neck: near('neck', 1.42, 0.95),
  shoulder: near('shoulder', 1.27, 1.15),
  elbow: near('elbow', 1.1, 1.25),
  hand: near('hand', 0.86, 1.2),
  'upper-back': near('upper-back', 1.27, 1.15, { turn: 180, down: 3 }),
  'lower-back': near('lower-back', 1.06, 1.15, { turn: 180, down: 3 }),
  hip: near('hip', 0.86, 1.2),
  knee: near('knee', 0.48, 1.2),
  foot: near('foot', 0.2, 1),
  balance: near('balance', 0.88, 2.45),
};
