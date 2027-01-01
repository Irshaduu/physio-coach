import type { SearchWords } from '../types';

export const search: SearchWords = {
  same: {
    abs: 'belly',
    acl: 'knee',
    arthritis: 'stiff',
    bottom: 'buttock',
    bum: 'buttock',
    calves: 'calf',
    carpal: 'wrist',
    core: 'belly',
    dumbbell: 'weight',
    fall: 'balance',
    feet: 'foot',
    groin: 'inner thigh',
    headache: 'neck',
    meniscus: 'knee',
    operation: 'surgery',
    posture: 'upper back',
    rotator: 'shoulder',
    sciatica: 'lower back',
    shin: 'front of your lower leg',
    spine: 'back',
    stomach: 'belly',
    tummy: 'belly',
    ...{ computer: 'desk', laptop: 'desk', office: 'desk', theraband: 'band', jar: 'grip' },
    ...{ cervical: 'neck', lumbar: 'lower back', sofa: 'chair', couch: 'chair', slr: 'raise' },
    ...{ waist: 'lower back', broom: 'stick', broomstick: 'stick' },
    ...{ tailbone: 'lower back', kneecap: 'knee' },
    walking: 'walk',
  },
  idle: `
    pain painful sore aching work exercise problem trouble a an the i me we you your he she is am be do
    ha could would should need like show help looking get make all this that there which who when
    with without for from of in at to and or but so while after no really too also much lot better right
    older elderly people day today hi hello go long morning evening cooking lose hard light heavy`,
  ends: 's',
  typed: (text) => text.replace(/(?<!\S)stif\S*/g, ' '), // but arthritis leads to the exercises for it
  plain: (text) =>
    text
      .replace(/can ?not/g, 'cant')
      .replace(/(?<!\S)u(?!\S)/g, 'you')
      .replace(/(?<!\S)r(?!\S)/g, 'are'),
};
