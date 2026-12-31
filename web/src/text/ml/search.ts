import type { SearchWords } from '../types';

/** Words change at their end. Without these signs വിരൽ is found in വിരലുകൾ. */
const ENDS: Record<string, string> = { ൽ: 'ല', ൾ: 'ള', ൻ: 'ന', ർ: 'ര', ൺ: 'ണ' };

export const search: SearchWords = {
  same: {
    എണീക്കൽ: 'എഴുന്നേൽക്ക',
    എണീക്കുക: 'എഴുന്നേൽക്ക',
    എഴുന്നേൽക്കുക: 'എഴുന്നേൽക്ക',
    കുതികാൽ: 'ഉപ്പൂറ്റി',
    ടവൽ: 'തോർത്ത്',
    നടക്കുക: 'നടക്ക',
    നടത്തം: 'നടക്ക',
    നട്ടെല്ല്: 'പുറം',
    പെരുവിരൽ: 'കാൽവിരൽ',
    ഭിത്തി: 'ചുമര്',
    മടമ്പ്: 'ഉപ്പൂറ്റി',
    മതിൽ: 'ചുമര്',
    മുട്ട്: 'കാൽമുട്ട്',
    മുതുക്: 'പുറം',
    ശ്വാസം: 'ശ്വസന',
    സർജറി: 'ഓപ്പറേഷൻ',
  },
  idle: 'വ്യായാമം വ്യായാമങ്ങൾ',
  ends: 'ു', // തോളു is what stays of തോളുവേദന; only നടു ends so by itself
  plain: (text) =>
    text
      .replaceAll('അരക്കെട്ട', 'ഇടുപ്പ') // the library has two words for the hips, and each finds both
      .replace(/[ൽൾൻർൺ\u0d4d\u0d02\u200c\u200d]/g, (sign) => ENDS[sign] ?? ''),
  typed: (text) => text.replace(/വേദന\S*/g, ' '),
};
