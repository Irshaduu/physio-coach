import type { SearchWords } from '../types';

/** Words change at their end. Without these signs വിരൽ is found in വിരലുകൾ. */
const ENDS: Record<string, string> = { ൽ: 'ല', ൾ: 'ള', ൻ: 'ന', ർ: 'ര', ൺ: 'ണ' };

/** Malayalam in Latin letters, as people type it: "kazhuthu", "kazuthu" and "kazhuttu" are one word. */
const inLatin = (text: string) =>
  text
    .replace(/([bcdgkpstz])h/g, '$1')
    .replaceAll('d', 't')
    .replaceAll('w', 'v')
    .replace(/([a-km-z])\1+/g, '$1'); // but "ball" is not the beginning of "balance"

export const search: SearchWords = {
  // For the search those are English words, so they lead to English ones.
  same: {
    ...{
      kalmutt: 'knee',
      mutt: 'knee',
      muttukal: 'knee',
      kazhuth: 'neck',
      pidali: 'neck',
      peradi: 'neck',
    },
    ...{
      thol: 'shoulder',
      tholl: 'shoulder',
      thola: 'shoulder',
      chumal: 'shoulder',
      muttukai: 'elbow',
    },
    ...{ nadu: 'lower back', naduv: 'lower back', oora: 'lower back', puram: 'upper back' },
    ...{
      purath: 'upper back',
      muthuk: 'upper back',
      arakett: 'hip',
      kay: 'hand',
      thallaviral: 'thumb',
    },
    ...{ idupp: 'hip', thuda: 'thigh', kaimutt: 'elbow', kaikuzha: 'wrist', kai: 'hand' },
    ...{ kasera: 'chair', chumar: 'wall', thorth: 'towel', panth: 'ball' },
    ...{ viral: 'finger', kal: 'leg', kanankal: 'ankle', uppooti: 'heel', padam: 'foot' },
    ...{ uppooty: 'heel', upputi: 'heel', madamb: 'heel', padath: 'foot', njeriyani: 'ankle' },
    ...{ viralukal: 'finger', kalviral: 'toe', kaipath: 'palm' },
    ...{ swasam: 'breathing', nattell: 'back', laptop: 'desk', കമ്പ്യൂട്ടർ: 'desk' },
    ...{ പിടലി: 'കഴുത്ത്', പെരടി: 'കഴുത്ത്', ചുമൽ: 'തോൾ', തോളത്ത്: 'തോൾ', ഊര: 'നടുവ്', ഊരയ്ക്ക്: 'നടുവ്' },
    ...{ മുട്ടുകൈ: 'കൈമുട്ട്', മുട്ടുകാൽ: 'കാൽമുട്ട്', ഞെരിയാണി: 'കണങ്കാൽ', ഞെരിയാണീ: 'കണങ്കാൽ' },
    ...{
      കയ്യ്: 'കൈ',
      കൈയ്: 'കൈ',
      കൈക്ക്: 'കൈ',
      മണിബന്ധം: 'കൈക്കുഴ',
      കൈവിരൽ: 'വിരൽ',
      ഇടുപ്പെല്ല്: 'ഇടുപ്പ്',
      നിതംബം: 'ഇടുപ്പ്',
    },
    ...{ മുട്ടുചിരട്ട: 'കാൽമുട്ട്', കാൽപാദം: 'പാദം', പാദത്ത്: 'പാദം', പുറത്ത്: 'പുറം' },
    ...{ വേച്ചു: 'ബാലൻസ്', ആടിപ്പോകുന്നു: 'ബാലൻസ്' },
    ...{ ബ്രിഡ്ജ്: 'bridge', പ്ലാങ്ക്: 'plank', സ്ക്വാട്ട്: 'squat' },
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
  idle: `
    ബുദ്ധിമുട്ട് നിങ്ങൾ നിങ്ങളുടെ ഉള്ള അല്ല ഒരു ആ ഇത് അത് എങ്ങനെ എവിടെ പറ്റിയ നല്ല നല്ലത് വെച്ച്
    പറ്റുന്നത് കുറയാൻ ശേഷം കൂടുതൽ ningal indo und venam vendi ath enthu enth engane pattiya nalla
    nallath maran`,
  // തോളു is what stays of തോളുവേദന; only നടു ends so by itself. The others say "for" and "in" the shoulder.
  ends: 'ു|ിന്|ിനു|ിന്റെ|ിനുള്ള|ിൽ|ിലെ|ിനെ|യിൽ|യ്ക്ക്|ക്ക്|inu|inte|il|yil|kku|ykku|u',
  plain: (text) =>
    inLatin(text)
      .replaceAll('സൌ', 'സൗ') // the same letter, from an older keyboard
      .replaceAll('ശബ്ധ', 'ശബ്ദ')
      .replaceAll('നെഞ്ഞ', 'നെഞ്ച')
      .replace(/ഞ്ഞ|സ്സ/g, ([one = '']) => one) // many write one of the two
      .replace(/(?:സ്വാസ|ശാസ)/g, 'ശ്വാസ')
      .replace(/(?:കയ്യിന്റെ|കയ്യുടെ|കൈയുടെ|കൈയ്യുടെ) (?=മുട്ട)/g, 'കൈ') // the "knee" of the arm
      .replace(/(?<!\S)kai(?:yute|yinte)? (?=mut)/g, 'kai')
      .replace(/കാലിന്റെ (?:അടി|ചുവട്)\S*/g, 'പാദം') // the sole
      .replace(/(?<!\S)kalinte ati\S*/g, 'patam')
      .replace(/(?<!\S)kal (?=viral)/g, 'kal')
      .replaceAll('അരക്കെട്ട', 'ഇടുപ്പ') // the library has two words for the hips, and each finds both
      .replace(/[ൽൾൻർൺ\u0d4d\u0d02\u200c\u200d]/g, (sign) => ENDS[sign] ?? ''),
  // That it hurts, and every form of "to do" and of "exercise".
  typed: (text) => text.replace(/(?:വേദന|vetana|(?<!\S)(?:ചെയ|cey|വയായാമ|vyayam))\S*/g, ' '),
};
