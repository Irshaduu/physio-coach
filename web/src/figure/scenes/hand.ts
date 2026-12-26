import type { Arm, Bones, Pose } from '../pose.ts';
import type { Scene } from '../scene.ts';

const CLOSE: Scene['frame'] = { at: [0, 1.26], wide: 0.4 };
/** Only the right hand and its forearm are shown. This body puts them where the camera looks. */
const BODY: Pose = { hips: [0.16, 0.85, -0.25] };
type More = Omit<Extract<Arm, { hand: unknown }>, 'hand'>;
/** The right hand held up, palm to the viewer, thumb to the left. */
const palm = (more: More): Pose => ({
  ...BODY,
  armR: { hand: [0, 1.2, 0.1], elbow: [0, -1, 0], thumb: [-1, 0, 0], along: [0, 1, 0], ...more },
});
/** The same hand from its thumb side, palm to the right. */
const edge = (more: More): Pose => ({
  ...BODY,
  armR: { hand: [0, 1.2, 0.1], elbow: [0, -1, 0], thumb: [0.25, 0, 1], along: [0, 1, 0], ...more },
});
const all = (bones: Bones) => [bones, bones, bones, bones];
const STRAIGHT = all([0, 0, 0]);
const BESIDE = [0.095, 0.045, 0.005] as const;

export const scenes: Record<string, Scene> = {
  'make-a-fist': {
    only: ['handR'],
    poses: [palm({ fist: 0 }), palm({ fist: 1 })],
    frame: CLOSE,
  },
  'hook-fist': {
    only: ['handR'],
    poses: [
      edge({ fingers: { bend: STRAIGHT, thumb: BESIDE } }),
      edge({ fingers: { bend: all([0, 95, 70]), thumb: BESIDE } }),
    ],
    frame: CLOSE,
  },
};
