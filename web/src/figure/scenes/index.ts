import type { Scene } from '../scene.ts';
import { scenes as balance } from './balance.ts';
import { scenes as elbow } from './elbow.ts';
import { scenes as foot } from './foot.ts';
import { scenes as hand } from './hand.ts';
import { scenes as hip } from './hip.ts';
import { scenes as knee } from './knee.ts';
import { scenes as lowerBack } from './lower-back.ts';
import { scenes as neck } from './neck.ts';
import { scenes as shoulder } from './shoulder.ts';
import { scenes as upperBack } from './upper-back.ts';

/** Every ready-made exercise as a picture, by its slug. */
export const SCENES: Record<string, Scene> = {
  ...neck,
  ...shoulder,
  ...elbow,
  ...hand,
  ...upperBack,
  ...lowerBack,
  ...hip,
  ...knee,
  ...foot,
  ...balance,
};
