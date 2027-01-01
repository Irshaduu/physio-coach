import { beforeAll, describe, expect, it } from 'vitest';
import { EXERCISES } from '../library';
import { fetchLanguage, type Language } from '../text/texts';
import { find as findIn, isNear, partsFor as partsIn, partsNamed } from './find-exercise';

/** In the app in Malayalam, where English words are found as well. */
const find = (words: string, language: Language = 'ml') => findIn(words, language);
const found = (words: string, language?: Language) => find(words, language).map(({ slug }) => slug);

beforeAll(async () => {
  await fetchLanguage('ml');
});

describe('finding an exercise', () => {
  it('knows its name, and the name that physiotherapists use', () => {
    expect(found('Bridge')[0]).toBe('bridge');
    expect(found('static quads')).toEqual(['quad-set']);
    expect(found('QUAD   set')[0]).toBe('quad-set');
  });

  it('knows what is needed, and what it is good for', () => {
    expect(found('towel')).toContain('towel-twist');
    expect(found('tennis elbow')).toContain('slow-wrist-lower');
    expect(found('after knee surgery')).toContain('heel-prop');
  });

  it('puts the exercises with a fitting name first', () => {
    const calf = find('calf');
    const named = calf.map(({ name, also }) => /calf/i.test(name + also));
    expect(named.indexOf(false)).toBeGreaterThan(0);
    expect(named.lastIndexOf(true)).toBeLessThan(named.indexOf(false));
  });

  it.each([
    ['knee pain', 'knee'],
    ['my neck hurts', 'neck'],
    ['മുട്ടുവേദന', 'മുട്ട്'],
    ['കഴുത്തു വേദന', 'കഴുത്ത്'],
  ])('"%s" finds what "%s" finds', (words, part) => {
    expect(found(words).length).toBeGreaterThan(3);
    expect(found(words)).toEqual(found(part));
  });

  it.each([
    ['knee pain', 'knee'],
    ['shoulder', 'shoulder'],
    ['my hand hurts', 'hand'],
    ['തോളുവേദന', 'shoulder'],
  ])('begins with that part of the body: "%s"', (words, part) => {
    const parts = find(words).map(({ body_part }) => body_part);
    const count = EXERCISES.filter(({ body_part }) => body_part === part).length;
    expect(parts.slice(0, count)).toEqual(Array(count).fill(part));
  });

  it('does not mix up the knee and the elbow, whose words are alike', () => {
    const parts = find('മുട്ടുവേദന').map(({ body_part }) => body_part);
    expect(parts[0]).toBe('knee');
    expect(parts).not.toContain('elbow');
    expect(find('കൈമുട്ടുവേദന').map(({ body_part }) => body_part)).not.toContain('knee');
  });

  it('finds the lower back by the word that people use', () => {
    expect(find('നടുവേദന').some(({ body_part }) => body_part === 'lower-back')).toBe(true);
  });

  it.each([
    ['tummy', 'plank'],
    ['core', 'side-plank'],
    ['glutes', 'bridge'],
    ['squats', 'mini-squat'],
    ['rotator cuff', 'band-pull-apart'],
    ['carpal tunnel', 'wrist-up-down'],
    ['sciatica', 'press-up-back'],
    ['my spine', 'cat-cow'],
    ['headaches', 'chin-tuck'],
    ['shin', 'toe-raise'],
    ['dumbbells', 'biceps-curl'],
    ['falls', 'stand-on-one-leg'],
    ['operation', 'quad-set'],
    ['meniscus', 'heel-slide'],
    ['വിരൽ', 'finger-spread'],
    ['ഉള്ളങ്കാൽ', 'foot-roll'],
    ['ബാലൻസ്', 'stand-on-one-leg'],
    ['ശ്വാസം', 'belly-breathing'],
    ['ഭിത്തി', 'wall-sit'],
    ['മടമ്പുവേദന', 'sole-stretch'],
    ['ടവൽ', 'towel-twist'],
    ['എഴുന്നേൽക്കുക', 'sit-to-stand'],
    ['എണീക്കൽ', 'mini-squat'],
    ['അരക്കെട്ട്', 'clamshell'],
    ['അരക്കെട്ട്', 'side-plank'],
    ['ഇടുപ്പ്', 'side-plank'],
    ['തോളുവേദന', 'pendulum'],
  ])('understands the everyday word "%s"', (words, slug) => {
    expect(found(words)).toContain(slug);
  });

  it('finds the same with English words, whatever the language of the app', () => {
    for (const words of ['towel', 'tennis elbow', 'knee pain', 'squats', 'sciatica']) {
      expect(found(words, 'en'), words).toEqual(found(words));
    }
  });

  it('finds nothing for words that no exercise has, and for no words', () => {
    expect(found('swimming')).toEqual([]);
    expect(found('  ')).toEqual([]);
  });
});

describe('a whole sentence', () => {
  it.each([
    ['Do you have plank?', 'plank'],
    ['what can I do with a tennis ball', 'foot-roll'],
    ['I sit all day at the computer', 'chair-back-bend'],
    ['മുട്ടിന് എന്തെങ്കിലും വ്യായാമം ഉണ്ടോ?', 'quad-set'],
    ['thol vedanakku enthu cheyyanam', 'pendulum'],
  ])('finds what it is about: "%s"', (words, slug) => {
    expect(found(words)).toContain(slug);
  });

  it('is about the part of the body when nothing fits all of it', () => {
    expect(found('my knee hurts when I climb the mountain')).toEqual(found('knee'));
    expect(partsIn('my knee hurts when I climb the mountain', 'en')).toEqual(['knee']);
  });

  it('can name several parts, among other things', () => {
    expect(partsNamed('knee pain and a stiff neck', 'en')).toEqual(['neck', 'knee']);
    expect(partsNamed('lower back pain with a towel', 'en')).toEqual(['lower-back']);
    expect(partsNamed('wake me up on sunday', 'en')).toEqual([]); // not the upper back
  });
});

describe('a wrong letter', () => {
  it.each([
    ['shoudler', 'shoulder'],
    ['ankel', 'ankle'],
    ['calf strech', 'calf stretch'],
    ['കഴുത്ത് വ്യയാമം', 'കഴുത്ത്'],
  ])('is forgiven: "%s" finds what "%s" finds', (typed, meant) => {
    expect(found(typed).length).toBeGreaterThan(0);
    expect(found(typed)).toEqual(found(meant));
  });

  it('may be wrong, missing, too many or have changed places, but not at the beginning', () => {
    for (const typed of ['shaulder', 'shulder', 'shoullder', 'shoudler']) {
      expect(isNear(typed, 'shoulder'), typed).toBe(true);
    }
    expect(isNear('towel', 'bowel')).toBe(false);
    expect(isNear('hard', 'heard')).toBe(false); // short words are too much alike
    expect(isNear('shoulder', 'should')).toBe(false);
  });
});

describe('finding an exercise in Indonesian', () => {
  beforeAll(async () => {
    await fetchLanguage('id');
  });

  it.each([
    ['sakit lutut', 'knee'],
    ['lututku nyeri', 'knee'],
    ['pundak pegal', 'shoulder'],
    ['sakit pinggang', 'lower-back'],
    ['latihan untuk leher', 'neck'],
    ['nyeri siku', 'elbow'],
    ['pergelangan tangan', 'hand'],
    ['engkel', 'foot'],
    ['panggul', 'hip'],
    ['bungkuk', 'upper-back'],
    ['sering jatuh', 'balance'],
  ])('begins with that part of the body: "%s"', (words, part) => {
    const parts = find(words, 'id').map(({ body_part }) => body_part);
    const count = EXERCISES.filter(({ body_part }) => body_part === part).length;
    expect(parts.slice(0, count)).toEqual(Array(count).fill(part));
  });

  it.each([
    ['pantat', 'bridge'],
    ['tembok', 'wall-sit'],
    ['dumbel', 'biceps-curl'],
    ['pernafasan', 'belly-breathing'],
    ['squat', 'mini-squat'],
    ['berjalan', 'march-on-the-spot'],
    ['jalan', 'heel-to-toe-walk'],
    ['stretching betis', 'calf-stretch'],
    ['rematik tangan', 'make-a-fist'],
    ['nyeri tumit', 'sole-stretch'],
    ['setelah operasi lutut', 'quad-set'],
    ['tennis elbow', 'slow-wrist-lower'],
    ['selangkangan', 'butterfly'],
    ['handuk', 'towel-twist'],
  ])('understands the everyday word "%s"', (words, slug) => {
    expect(found(words, 'id')).toContain(slug);
  });
});

it.each([
  ['knee pain', ['knee']],
  ['മുട്ടുവേദന', ['knee']],
  ['back', ['upper-back', 'lower-back']],
  ['sciatica', ['lower-back']],
  ['towel', []],
  ['  ', []],
])('"%s" is about %j', (typed, parts) => {
  expect(partsIn(typed, 'ml')).toEqual(parts);
});
