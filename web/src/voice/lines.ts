/** Every fixed line the coach says. Screen texts are in src/text. */
export type Phrase = {
  en: string;
  ml: string;
  /** Lines that name the knee play only for knee workouts. */
  body_part?: 'knee';
  /** For encouraging lines: early up to 40 % of this workout, middle up to 75 %, then late. */
  when?: 'early' | 'middle' | 'late';
};

/**
 * After a change here, run scripts/make-voice.py: every Malayalam text needs its sound file. No line
 * may tell people to go on in spite of pain or tiredness.
 */
export const lines = {
  workout: { en: 'Exercise', ml: 'വ്യായാമം' }, // then its number
  rep: { en: 'Rep', ml: 'തവണ' }, // then its number
  hold: { en: 'Hold', ml: 'പിടിക്കൂ' },
  go: { en: 'Keep moving', ml: 'ചെയ്തുകൊണ്ടിരിക്കൂ' },
  slowly: { en: 'Slowly', ml: 'പതുക്കെ' },
  other_side: { en: 'Now the other side.', ml: 'ഇനി മറ്റേ വശം.' },
  relax: { en: 'Relax', ml: 'അയച്ചു വിടൂ' },
  last_relax: { en: 'And relax. Well done.', ml: 'അയച്ചു വിടൂ. നന്നായിരുന്നു.' },
  rest: { en: 'Take a short rest.', ml: 'കുറച്ചു നേരം വിശ്രമിക്കൂ.' },
  next_up: { en: 'Next up:', ml: 'അടുത്തത്:' }, // then the name
  done: { en: 'You finished your session. Well done.', ml: 'ഈ സെഷൻ കഴിഞ്ഞു. വളരെ നന്നായി.' },
  safety: {
    en: 'Stop if you feel sharp pain. This app does not replace a doctor or physiotherapist.',
    ml: 'കുത്തുന്ന വേദനയോ കഠിനമായ വേദനയോ തോന്നിയാൽ നിർത്തുക. ഈ ആപ്പ് ഡോക്ടർക്കോ ഫിസിയോതെറാപ്പിസ്റ്റിനോ പകരമല്ല.',
  },

  // Encouraging lines, one before every fourth rep.
  early_breathing: {
    when: 'early',
    en: 'Keep breathing, smooth and steady.',
    ml: 'ഒരേ താളത്തിൽ പതുക്കെ ശ്വസിക്കൂ.',
  },
  early_no_rush: {
    when: 'early',
    en: 'You are doing great. No need to rush.',
    ml: 'നന്നായി ചെയ്യുന്നുണ്ട്. ധൃതി വേണ്ട, പതുക്കെ മതി.',
  },
  early_focus: {
    when: 'early',
    en: 'Focus on the movement, not the count.',
    ml: 'എണ്ണം നോക്കണ്ട, ചെയ്യുന്നതിൽ ശ്രദ്ധിക്കൂ.',
  },
  early_free_breath: {
    when: 'early',
    en: "Don't hold your breath. Let it flow.",
    ml: 'ശ്വാസം പിടിച്ചു വെക്കരുത്. സാധാരണ പോലെ ശ്വസിക്കൂ.',
  },
  early_in_and_out: {
    when: 'early',
    en: 'Breathe in gently, breathe out slowly.',
    ml: 'ശ്വാസം പതുക്കെ എടുക്കൂ, പതുക്കെ വിടൂ.',
  },
  early_one_second: {
    when: 'early',
    en: 'Take it one second at a time.',
    ml: 'ഓരോ സെക്കൻഡായി പതുക്കെ ചെയ്യാം.',
  },
  early_rhythm: {
    when: 'early',
    en: 'Great start. Keep this rhythm.',
    ml: 'നല്ല തുടക്കം. ഇതേ താളത്തിൽ തുടരാം.',
  },
  early_smooth: {
    when: 'early',
    en: 'Slow and smooth is just right.',
    ml: 'പതുക്കെ, ഒരേ രീതിയിൽ. അതാണ് ശരി.',
  },
  early_comfort: {
    when: 'early',
    en: 'Go only as far as feels comfortable.',
    ml: 'സുഖമായി പറ്റുന്നത്ര മാത്രം ചെയ്താൽ മതി.',
  },
  early_today: {
    when: 'early',
    en: 'You are doing very well today.',
    ml: 'ഇന്ന് വളരെ നന്നായി ചെയ്യുന്നുണ്ട്.',
  },
  early_energy: { when: 'early', en: 'You have good energy today.', ml: 'ഇന്ന് നല്ല ഉഷാറിലാണല്ലോ!' },
  early_knee_gentle: {
    when: 'early',
    body_part: 'knee',
    en: 'Be gentle with your knee.',
    ml: 'മുട്ടിന് അധികം ആയാസം കൊടുക്കണ്ട.',
  },
  early_knee_slow: {
    when: 'early',
    body_part: 'knee',
    en: 'Move slowly. No sudden movements with the knee.',
    ml: 'മുട്ട് പെട്ടെന്ന് അനക്കരുത്, പതുക്കെ മതി.',
  },
  middle_control: {
    when: 'middle',
    en: 'Good control. Keep it like that.',
    ml: 'നല്ല നിയന്ത്രണം. ഇങ്ങനെ തന്നെ തുടരാം.',
  },
  middle_step: {
    when: 'middle',
    en: 'Every time is a step towards recovery.',
    ml: 'ഓരോ തവണയും സുഖപ്പെടലിലേക്കുള്ള ഒരു ചുവടാണ്.',
  },
  middle_for_yourself: {
    when: 'middle',
    en: 'You are doing this for yourself.',
    ml: 'ഇത് നിങ്ങൾ നിങ്ങൾക്കു വേണ്ടി ചെയ്യുന്നതാണ്.',
  },
  middle_exactly: {
    when: 'middle',
    en: 'That is it, exactly like that.',
    ml: 'അതെ, ഇങ്ങനെ തന്നെ മതി.',
  },
  middle_regular: {
    when: 'middle',
    en: 'Practising regularly is what helps most.',
    ml: 'മുടങ്ങാതെ ചെയ്യുന്നതാണ് ഏറ്റവും ഗുണം ചെയ്യുക.',
  },
  middle_small: {
    when: 'middle',
    en: 'Every small movement matters.',
    ml: 'ഓരോ ചെറിയ ചലനത്തിനും വിലയുണ്ട്.',
  },
  middle_right_way: {
    when: 'middle',
    en: 'You are on the right track.',
    ml: 'നിങ്ങൾ ശരിയായ വഴിയിലാണ്.',
  },
  middle_may_rest: {
    when: 'middle',
    en: 'You can pause and rest whenever you need to.',
    ml: 'ആവശ്യമെങ്കിൽ ഇടയ്ക്ക് ഒന്ന് വിശ്രമിക്കാം.',
  },
  middle_forward: {
    when: 'middle',
    en: 'You are moving forward beautifully.',
    ml: 'വളരെ നന്നായി മുന്നോട്ട് പോകുന്നുണ്ട്.',
  },
  middle_proud: {
    when: 'middle',
    en: 'You can be proud of this effort.',
    ml: 'ഈ പരിശ്രമത്തിൽ നിങ്ങൾക്ക് അഭിമാനിക്കാം.',
  },
  middle_so_far: {
    when: 'middle',
    en: 'You have done a good part already.',
    ml: 'നല്ലൊരു ഭാഗം ചെയ്തു കഴിഞ്ഞു.',
  },
  middle_knee_exercise: {
    when: 'middle',
    body_part: 'knee',
    en: 'This is good exercise for your knee.',
    ml: 'മുട്ടിന് ഇത് നല്ല വ്യായാമമാണ്.',
  },
  middle_knee_care: {
    when: 'middle',
    body_part: 'knee',
    en: 'You are taking good care of your knee.',
    ml: 'നിങ്ങൾ മുട്ടിനെ നന്നായി ശ്രദ്ധിക്കുന്നുണ്ട്.',
  },
  late_with_you: { when: 'late', en: 'I am right here with you.', ml: 'ഞാൻ കൂടെത്തന്നെയുണ്ട്.' },
  late_tomorrow: {
    when: 'late',
    en: 'A little effort today helps you tomorrow.',
    ml: 'ഇന്നത്തെ ചെറിയ പരിശ്രമം നാളെ ഗുണം ചെയ്യും.',
  },
  late_patience: {
    when: 'late',
    en: 'Recovery takes patience, and you have it.',
    ml: 'സുഖപ്പെടാൻ ക്ഷമ വേണം. നിങ്ങൾക്ക് അതുണ്ട്.',
  },
  late_almost: { when: 'late', en: 'This one is almost done.', ml: 'ഇത് തീരാറായി.' },
  late_little_left: { when: 'late', en: 'Only a little is left.', ml: 'ഇനി കുറച്ചു മാത്രം ബാക്കി.' },
  late_soon: { when: 'late', en: 'You can relax in just a moment.', ml: 'അൽപ്പം കഴിഞ്ഞാൽ വിശ്രമിക്കാം.' },
  late_together: {
    when: 'late',
    en: "Let's finish this one together.",
    ml: 'നമുക്കിത് ഒരുമിച്ച് തീർക്കാം.',
  },
  late_body: {
    when: 'late',
    en: 'You are doing something good for your body today.',
    ml: 'ശരീരത്തിന് നല്ലൊരു കാര്യമാണ് ഇന്ന് ചെയ്യുന്നത്.',
  },
  late_calm: { when: 'late', en: 'Nice and calm until the end.', ml: 'അവസാനം വരെ ശാന്തമായി ചെയ്യാം.' },
  late_determined: {
    when: 'late',
    en: 'Your determination is wonderful.',
    ml: 'നിങ്ങളുടെ നിശ്ചയദാർഢ്യം ഗംഭീരമാണ്.',
  },
  late_worth_it: {
    when: 'late',
    en: 'Your effort is worth it.',
    ml: 'നിങ്ങളുടെ പരിശ്രമം വെറുതെയാവില്ല.',
  },
  late_excellent: {
    when: 'late',
    en: 'Excellent. You are doing so well.',
    ml: 'ഗംഭീരം! വളരെ നന്നായി ചെയ്യുന്നുണ്ട്.',
  },
  late_knee_good: {
    when: 'late',
    body_part: 'knee',
    en: 'This does your knee good.',
    ml: 'നിങ്ങളുടെ മുട്ടിന് ഇത് ഗുണം ചെയ്യും.',
  },
  late_knee_rest: {
    when: 'late',
    body_part: 'knee',
    en: 'Nearly there. Your knee can rest soon.',
    ml: 'തീരാറായി. മുട്ടിന് ഉടനെ വിശ്രമിക്കാം.',
  },
} satisfies Record<string, Phrase>;

export type PhraseId = keyof typeof lines;

/** The numbers that have a sound file: every rep, and the seconds of a long hold. */
export const numbers = [
  ...Array.from({ length: 50 }, (_, index) => index + 1),
  ...[60, 70, 80, 90, 100, 110, 120],
];
