/** Every fixed line the coach says. Screen texts are in src/text. */
export type Phrase = {
  en: string;
  ml: string;
  /** Lines that name the knee play only for knee workouts. */
  body_part?: 'knee';
  /** For encouraging lines: early up to 40 % of this workout, middle up to 75 %, then late. */
  when?: 'early' | 'middle' | 'late';
};

export const lines = {
  workout: { en: 'Workout', ml: 'വ്യായാമം' }, // then its number
  rep: { en: 'Rep', ml: 'തവണ' }, // then its number
  hold: { en: 'Hold', ml: 'പിടിക്കൂ' },
  relax: { en: 'Relax', ml: 'അയച്ചു വിടൂ' },
  last_relax: { en: 'And relax. Well done.', ml: 'അയച്ചു വിടൂ. നന്നായിരുന്നു.' },
  rest: { en: 'Rest for a minute.', ml: 'ഒരു മിനിറ്റ് വിശ്രമിക്കൂ.' },
  next_up: { en: 'Next up', ml: 'അടുത്തത്' }, // then the name
  done: { en: 'You finished your workout. Well done.', ml: 'വ്യായാമം പൂർത്തിയായി. വളരെ നന്നായി.' },
  safety: {
    en: 'Stop if you feel sharp pain. This app does not replace a doctor or physiotherapist.',
    ml: 'കഠിനമായ വേദന തോന്നിയാൽ നിർത്തുക. ഈ ആപ്പ് ഡോക്ടർക്കോ ഫിസിയോതെറാപ്പിസ്റ്റിനോ പകരമല്ല.',
  },
} satisfies Record<string, Phrase>;

export type PhraseId = keyof typeof lines;
