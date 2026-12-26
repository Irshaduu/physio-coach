import { sin } from '../math.ts';
import type { Pose } from '../pose.ts';
import type { Scene } from '../scene.ts';
import { stand } from './basics.ts';

/** Heels lifted by so many degrees: the hips go up by the same way. */
const onToes = (heel: number): Pose => ({
  ...stand(90),
  hips: [0, 0.914 + 0.135 * sin(heel), 0],
  legL: { stand: [0, 0, -0.09], heel },
  legR: { stand: [0, 0, 0.09], heel },
});

export const scenes: Record<string, Scene> = {
  'heel-raise': {
    view: { turn: 20 },
    poses: [onToes(0), onToes(38)],
    feel: [{ joint: 'kneeR', to: 'ankleR', part: 0.35, plus: [-0.04, 0, 0.03], r: 0.09 }],
    arrows: [{ joint: 'heelR', beside: [-0.09, 0] }],
    frame: { at: [0, 0.3], wide: 1.1 },
  },
};
