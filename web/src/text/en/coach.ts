import { COACH } from '../names.ts';

/**
 * Everything the coach says besides the exercises. Each text is one whole sentence and has a recorded
 * sound: after a change here, run scripts/make-voice.py. The other languages have the same sentences,
 * and in each pack the same number of them.
 *
 * No line may tell people to go on in spite of pain or tiredness, praise what the app cannot see, or
 * promise that something heals. The coach is the voice of the app: she never sounds like a doctor or a
 * physiotherapist, or as if she could see somebody.
 */
export const coach = {
  /** Who speaks. It is part of the name of each sound file, so a new voice never plays an old sound. */
  voice: 'kokoro heart',
  lines: {
    /** Before the very first session. Said every day it would soon be too much. */
    introduction: `Hi, I'm ${COACH.en}, your coach. I'll be with you today, from the first exercise to the last.`,
    hold: 'Hold.',
    go: 'Keep moving.',
    slowly: 'Slowly.',
    relax: 'Relax.',
    last_one: 'Last one.',
    last_on_side: 'Last one on this side.',
    other_side: 'Now the other side, just as calmly.',
    next: 'Next exercise.', // then its name
    own: 'This is one of your own exercises. Look at the screen.',
    skipped: 'That is all right. We go on.',
    again: "Good. Let's go on.",
    safety: 'Stop if you feel sharp pain. This app does not replace a doctor or physiotherapist.',
  },
  /** Several for the same moment. See `lineFor` in src/voice/lines.ts. */
  packs: {
    start: [
      "Good to see you. Let's begin.",
      'Take your time. I am with you.',
      "Let's start slowly.",
      `Hi, ${COACH.en} here. Let's begin.`,
    ],
    /** When half of the times are done. */
    half: [
      'Halfway there.',
      'Keep breathing, nice and easy.',
      'You move, I count.',
      'Slowly. There is no hurry.',
      'I am right here with you.',
      'Only as far as it feels good.',
      'Half of it is done already.',
      'If you need a break, press Pause.',
      'Take it one second at a time.',
      'You are doing this for yourself.',
      'Slow and smooth is just right.',
      "Don't hold your breath. Let it flow.",
      "Now the second half. Let's do it together.",
      'You have time. Take it.',
      'Breathe in gently, breathe out slowly.',
      'Doing it regularly is what counts.',
    ],
    /** After an exercise, right after "Relax". */
    over: [
      'Well done. Rest now.',
      'That one is finished.',
      'Good work. Take a breath.',
      'You did it. Take a moment.',
      'That one is behind you. Well done.',
      'Done. Let everything go loose.',
      'Good. That was the whole exercise.',
      'One more finished. Well done.',
      'And that one is done.',
    ],
    end: [
      'That was everything. Well done.',
      'Finished. You can be proud of today.',
      'All done. Rest a little now.',
      'That was the last one. See you next time.',
    ],
    /** When somebody stops before the end. */
    early: ['The rest can wait until next time.', 'What you did counts.'],
  },
  /** The seconds of a hold that are spoken, see COUNTED. Each of them has to fit into its second. */
  counts:
    'One, Two, Three, Four, Five, Six, Seven, Eight, Nine, Ten, Eleven, Twelve, Thirteen, Fourteen, Fifteen, Sixteen, Seventeen, Eighteen, Nineteen, Twenty, Thirty, Forty, Fifty, Sixty, Seventy, Eighty, Ninety, One hundred, One ten, One twenty',
  /** Before each time. */
  time: (n: number): string => `Number ${n}.`,
  /** Before each exercise. */
  exercise: (n: number): string => `Exercise ${n}.`,
};
