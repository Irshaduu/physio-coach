import type { LanguageFile } from '../types';
import { coach } from './coach';
import balance from './library/balance.json';
import elbow from './library/elbow.json';
import foot from './library/foot.json';
import hand from './library/hand.json';
import hip from './library/hip.json';
import index from './library/index.json';
import knee from './library/knee.json';
import lowerBack from './library/lower-back.json';
import neck from './library/neck.json';
import shoulder from './library/shoulder.json';
import upperBack from './library/upper-back.json';
import { privacy } from './privacy';
import { screens } from './screens';
import { search } from './search';

export const words: LanguageFile = {
  screens,
  coach,
  privacy,
  search,
  library: {
    ...index,
    exercises: {
      ...{ ...neck, ...shoulder, ...elbow, ...hand, ...upperBack },
      ...{ ...lowerBack, ...hip, ...knee, ...foot, ...balance },
    },
  },
};
