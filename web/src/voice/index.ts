import { readClip } from '../db';
import type { Line, Speaker } from '../engine';
import { FIXED, fixedClip } from './clips';
import { type PhoneVoice, phoneVoice, unlockPhoneVoice } from './phone';
import { type Playing, quiet, within } from './playing';
import { playSound, tone } from './sound';
import { textOf, timeFor, type Words, wholeText } from './text';

export { loadFixedClips } from './clips';
export { textOf, wholeText } from './text';

/** Everything that decides how a line sounds. */
export type Manner = Words & PhoneVoice;

const TO_READ = 500; // the settings, from the phone
const TO_FETCH = 1500; // a sound, possibly from the internet
const TONE = 0.5;

/**
 * The coach's voice. `say` never fails and always ends, and every new `say` silences the one
 * before, also while that one is still loading. `manner` is asked again at every line, so a change
 * of language or speed is heard at once.
 */
export function createVoice(manner: () => Promise<Manner>): Speaker & { unlock(): void } {
  let turn = 0;
  let now: Playing | null = null;
  let known: Manner = {
    language: 'en',
    voice: null,
    speed: 1,
    items: [],
    person: '',
  };

  function silence() {
    turn++;
    now?.stop();
    now = null;
  }

  async function say(lines: Line[]): Promise<void> {
    silence();
    const mine = turn;
    const old = () => mine !== turn;
    /** True when it was heard, or when nobody wants to hear it any more. */
    const hear = async (start: () => Playing | null) => {
      if (old()) return true;
      now = start();
      return now ? now.ended : false;
    };
    /** When the voice is missing: a tone, and time to read the text on the screen. */
    const show = async (text: string, sound = true) => {
      if (sound) await hear(() => playSound(tone(TONE)));
      await hear(() => quiet(timeFor(text)));
    };

    known = await within(TO_READ, manner(), known);
    if (known.language === 'en') {
      const text = wholeText(lines, known);
      if (text && !(await hear(() => phoneVoice(text, known)))) await show(text);
      return;
    }

    let toned = false;
    for (const line of lines) {
      if (old()) return;
      const text = textOf(line, known);
      if (!text) continue;
      const clip = await within(TO_FETCH, clipOf(line, text), null);
      if (clip && (await hear(() => playSound(mp3(clip), known.speed)))) continue;
      if (await hear(() => phoneVoice(text, known))) continue;
      await show(text, !toned);
      toned = true;
    }
  }

  return {
    say,
    silence,
    /** Call it first in the tap on Start, Continue or Go on. Otherwise iPhones stay silent. */
    unlock() {
      silence();
      now = playSound(tone(0));
      unlockPhoneVoice();
    },
  };
}

const mp3 = (clip: ArrayBuffer) => new Blob([clip], { type: 'audio/mpeg' });

/** The Malayalam sound of one piece, or null. */
async function clipOf(line: Line, text: string): Promise<ArrayBuffer | null> {
  if (FIXED.has(text)) return fixedClip(text);
  if (line.say === 'name' || line.say === 'description') return readClip(line.workout_id, line.say);
  return line.say === 'person' ? readClip('me', 'person') : null;
}
