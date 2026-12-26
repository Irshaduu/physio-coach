import { describe, expect, it } from 'vitest';
import { find } from './find-exercise';

const found = (words: string) => find(words).map(({ slug }) => slug);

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

  it('finds the lower back by the word that people use', () => {
    expect(find('നടുവേദന').some(({ body_part }) => body_part === 'lower-back')).toBe(true);
  });

  it('finds nothing for words that no exercise has, and for no words', () => {
    expect(found('swimming')).toEqual([]);
    expect(found('  ')).toEqual([]);
  });
});
