/**
 * Everything the coach says besides the exercises. Each text is one whole sentence and has a recorded
 * sound in each language: after a change here, run scripts/make-voice.py. Screen texts are in
 * src/text.
 *
 * No line may tell people to go on in spite of pain or tiredness, praise what the app cannot see, or
 * promise that something heals. The coach is the voice of the app: she never sounds like a doctor or a
 * physiotherapist, or as if she could see somebody.
 */
import { COACH } from '../text/names.ts';
import type { Language } from '../text/texts';

export type Phrase = Record<Language, string>;

/** Who speaks. It is part of the name of each sound file, so a new voice never plays an old sound. */
export const VOICES: Phrase = { en: 'kokoro heart', ml: 'google' };

export const lines = {
  /** Before the very first session. Said every day it would soon be too much. */
  introduction: {
    en: `Hi, I'm ${COACH.en}, your coach. I'll be with you today, from the first exercise to the last.`,
    ml: `ഹായ്, ഞാൻ ${COACH.ml}, നിങ്ങളുടെ കോച്ച്. ഇന്ന് ആദ്യത്തെ വ്യായാമം മുതൽ അവസാനത്തേതു വരെ ഞാൻ കൂടെയുണ്ടാകും.`,
  },
  hold: { en: 'Hold.', ml: 'പിടിക്കൂ.' },
  go: { en: 'Keep moving.', ml: 'പതുക്കെ തുടരൂ.' },
  slowly: { en: 'Slowly.', ml: 'പതുക്കെ.' },
  relax: { en: 'Relax.', ml: 'മതി.' },
  last_one: { en: 'Last one.', ml: 'ഇത് അവസാനത്തേത്.' },
  last_on_side: { en: 'Last one on this side.', ml: 'ഈ വശം ഇത് അവസാനത്തേത്.' },
  other_side: {
    en: 'Now the other side, just as calmly.',
    ml: 'ഇനി മറ്റേ വശം. അതുപോലെ പതുക്കെ.',
  },
  next: { en: 'Next exercise.', ml: 'അടുത്ത വ്യായാമം.' }, // then its name
  own: {
    en: 'This is one of your own exercises. Look at the screen.',
    ml: 'ഇത് നിങ്ങളുടെ സ്വന്തം വ്യായാമം. സ്ക്രീനിൽ നോക്കൂ.',
  },
  skipped: { en: 'That is all right. We go on.', ml: 'സാരമില്ല. നമുക്ക് തുടരാം.' },
  again: { en: "Good. Let's go on.", ml: 'ശരി, നമുക്ക് തുടരാം.' },
  safety: {
    en: 'Stop if you feel sharp pain. This app does not replace a doctor or physiotherapist.',
    ml: 'കുത്തുന്ന വേദനയോ കഠിനമായ വേദനയോ തോന്നിയാൽ നിർത്തുക. ഈ ആപ്പ് ഡോക്ടർക്കോ ഫിസിയോതെറാപ്പിസ്റ്റിനോ പകരമല്ല.',
  },
} satisfies Record<string, Phrase>;

/** Several for the same moment. See `lineFor`. */
export const packs = {
  start: [
    { en: "Good to see you. Let's begin.", ml: 'കണ്ടതിൽ സന്തോഷം. നമുക്ക് തുടങ്ങാം.' },
    { en: 'Take your time. I am with you.', ml: 'ധൃതി വേണ്ട. ഞാൻ കൂടെയുണ്ട്.' },
    { en: "Let's start slowly.", ml: 'പതുക്കെ തുടങ്ങാം.' },
    { en: `Hi, ${COACH.en} here. Let's begin.`, ml: `ഹായ്, ${COACH.ml}യാണ്. നമുക്ക് തുടങ്ങാം.` },
  ],
  /** When half of the times are done. */
  half: [
    { en: 'Halfway there.', ml: 'പകുതിയായി.' },
    { en: 'Keep breathing, nice and easy.', ml: 'സാധാരണ പോലെ ശ്വസിക്കൂ.' },
    { en: 'You move, I count.', ml: 'നിങ്ങൾ ചെയ്താൽ മതി, ഞാൻ എണ്ണാം.' },
    { en: 'Slowly. There is no hurry.', ml: 'പതുക്കെ മതി. ധൃതി വേണ്ട.' },
    { en: 'I am right here with you.', ml: 'ഞാൻ കൂടെത്തന്നെയുണ്ട്.' },
    { en: 'Only as far as it feels good.', ml: 'ബുദ്ധിമുട്ടില്ലാതെ പറ്റുന്നത്ര മാത്രം മതി.' },
    { en: 'Half of it is done already.', ml: 'പകുതി ചെയ്തു കഴിഞ്ഞു.' },
    { en: 'If you need a break, press Pause.', ml: 'ക്ഷീണം തോന്നിയാൽ ഇടവേള എടുക്കാം.' },
    { en: 'Take it one second at a time.', ml: 'ഓരോ സെക്കൻഡായി പതുക്കെ ചെയ്യാം.' },
    { en: 'You are doing this for yourself.', ml: 'ഇത് നിങ്ങൾക്കു വേണ്ടിത്തന്നെയാണ്.' },
    { en: 'Slow and smooth is just right.', ml: 'പതുക്കെ, ഒരേ താളത്തിൽ. അതാണ് ശരി.' },
    { en: "Don't hold your breath. Let it flow.", ml: 'ശ്വാസം പിടിച്ചു വെക്കരുത്.' },
    { en: "Now the second half. Let's do it together.", ml: 'ബാക്കി പകുതി നമുക്ക് ഒരുമിച്ച് ചെയ്യാം.' },
    { en: 'You have time. Take it.', ml: 'സമയമുണ്ട്. പതുക്കെ ചെയ്യൂ.' },
    { en: 'Breathe in gently, breathe out slowly.', ml: 'ശ്വാസം പതുക്കെ എടുക്കൂ, പതുക്കെ വിടൂ.' },
    { en: 'Doing it regularly is what counts.', ml: 'മുടങ്ങാതെ ചെയ്യുന്നതാണ് പ്രധാനം.' },
  ],
  /** After an exercise, right after "Relax". */
  over: [
    { en: 'Well done. Rest now.', ml: 'നന്നായി. ഇനി വിശ്രമിക്കൂ.' },
    { en: 'That one is finished.', ml: 'ഒരെണ്ണം കഴിഞ്ഞു.' },
    { en: 'Good work. Take a breath.', ml: 'നന്നായി ചെയ്തു. ഒന്ന് ശ്വാസമെടുക്കൂ.' },
    { en: 'You did it. Take a moment.', ml: 'ചെയ്തു തീർത്തു. ഒന്ന് വിശ്രമിക്കാം.' },
    { en: 'That one is behind you. Well done.', ml: 'അത് കഴിഞ്ഞു. നന്നായിരുന്നു.' },
    { en: 'Done. Let everything go loose.', ml: 'കഴിഞ്ഞു. ശരീരം അയച്ചിടൂ.' },
    { en: 'Good. That was the whole exercise.', ml: 'നന്നായി. ഈ വ്യായാമം മുഴുവനായി.' },
    { en: 'One more finished. Well done.', ml: 'ഒന്നുകൂടി തീർന്നു. നന്നായി.' },
    { en: 'And that one is done.', ml: 'അതും കഴിഞ്ഞു.' },
  ],
  end: [
    { en: 'That was everything. Well done.', ml: 'എല്ലാം കഴിഞ്ഞു. വളരെ നന്നായി.' },
    { en: 'Finished. You can be proud of today.', ml: 'കഴിഞ്ഞു. ഇന്ന് നിങ്ങൾക്ക് അഭിമാനിക്കാം.' },
    { en: 'All done. Rest a little now.', ml: 'എല്ലാം തീർന്നു. ഇനി അൽപ്പം വിശ്രമിക്കൂ.' },
    { en: 'That was the last one. See you next time.', ml: 'ഇന്നത്തേത് കഴിഞ്ഞു. അടുത്ത തവണ കാണാം.' },
  ],
  /** When somebody stops before the end. */
  early: [
    { en: 'The rest can wait until next time.', ml: 'ബാക്കി അടുത്ത തവണ ചെയ്യാം.' },
    { en: 'What you did counts.', ml: 'ചെയ്തതെല്ലാം കണക്കിലുണ്ട്.' },
  ],
} satisfies Record<string, Phrase[]>;

export type Moment = keyof typeof packs;

const STEP = 7; // no pack can be divided by it, so every line has its turn

/**
 * The line for the `use`-th time that this moment comes in a session, from 0. The next session goes
 * on further down the pack, so nobody hears the same line twice in one session, or first every day.
 */
export function lineFor(moment: Moment, session: number, use: number): Phrase {
  const pack: Phrase[] = packs[moment];
  return pack[(STEP * session + use) % pack.length] as Phrase;
}

/** The seconds of a hold, spoken. Each of them has to fit into its second. */
export const COUNTED = [
  ...Array.from({ length: 20 }, (_, index) => index + 1),
  ...[30, 40, 50, 60, 70, 80, 90, 100, 110, 120],
];
const COUNTS: Phrase = {
  en: 'One, Two, Three, Four, Five, Six, Seven, Eight, Nine, Ten, Eleven, Twelve, Thirteen, Fourteen, Fifteen, Sixteen, Seventeen, Eighteen, Nineteen, Twenty, Thirty, Forty, Fifty, Sixty, Seventy, Eighty, Ninety, One hundred, One ten, One twenty',
  ml: 'ഒന്ന്, രണ്ട്, മൂന്ന്, നാല്, അഞ്ച്, ആറ്, ഏഴ്, എട്ട്, ഒമ്പത്, പത്ത്, പതിനൊന്ന്, പന്ത്രണ്ട്, പതിമൂന്ന്, പതിനാല്, പതിനഞ്ച്, പതിനാറ്, പതിനേഴ്, പതിനെട്ട്, പത്തൊമ്പത്, ഇരുപത്, മുപ്പത്, നാൽപ്പത്, അമ്പത്, അറുപത്, എഴുപത്, എൺപത്, തൊണ്ണൂറ്, നൂറ്, നൂറ്റിപ്പത്ത്, നൂറ്റിയിരുപത്',
};

/** "Seven", or nothing for a second that is not spoken. */
export const countText = (n: number, language: Language): string =>
  COUNTS[language].split(', ')[COUNTED.indexOf(n)] ?? '';

/** In Malayalam "twenty-one" is one word, and so are all up to 49. A vowel becomes its sign there. */
const SIGNS: Record<string, string> = { അ: '', ആ: 'ാ', എ: 'െ', ഏ: 'േ', ഒ: 'ൊ' };

function malayalam(n: number): string {
  const whole = countText(n, 'ml');
  if (whole) return whole;
  const one = countText(n % 10, 'ml');
  const sign = SIGNS[one.charAt(0)];
  return `${countText(n - (n % 10), 'ml')}ത${sign === undefined ? `ി${one}` : sign + one.slice(1)}`;
}

/** The most times that somebody can choose, see LIMITS. */
export const MOST_TIMES = 50;
/** "Number 3.", and in Malayalam "The third one." */
export const timeText = (n: number, language: Language): string =>
  language === 'ml' ? `${malayalam(n).slice(0, -1)}ാമത്തേത്.` : `Number ${n}.`;

/** Beyond this the coach says only "Next exercise". */
export const MOST_EXERCISES = 20;
export const exerciseText = (n: number, language: Language): string =>
  n > MOST_EXERCISES ? lines.next[language] : language === 'ml' ? `വ്യായാമം ${n}.` : `Exercise ${n}.`;

const upTo = (most: number) => Array.from({ length: most }, (_, index) => index + 1);

/** Every text that is not an exercise, for scripts/make-voice.py and for loading. */
export const sentences = (language: Language): string[] => [
  ...Object.values<Phrase>(lines).map((line) => line[language]),
  ...Object.values<Phrase[]>(packs).flatMap((pack) => pack.map((line) => line[language])),
  ...upTo(MOST_EXERCISES).map((n) => exerciseText(n, language)),
  ...upTo(MOST_TIMES).map((n) => timeText(n, language)),
];
export const counts = (language: Language): string[] => COUNTED.map((n) => countText(n, language));
