import type { Line, Speaker } from '../engine';
import { soundOf } from './clips';
import { type Playing, quiet, within } from './playing';
import { playSound, tone } from './sound';
import { textOf, timeFor, type Words } from './text';

export { loadSounds } from './clips';
export { textOf } from './text';

const TO_FETCH = 1500; // a sound, possibly from the internet
const TO_FETCH_A_SECOND = 400; // that one has to begin while its second lasts
const TONE = 0.4;

/**
 * The coach's voice: recorded sounds, always the same person. `say` never fails and always ends, and
 * every new `say` silences the one before, also while that one is still loading. When a sound is
 * missing there is a soft tone, and time to read the text on the screen, but never another voice.
 */
export function createVoice(words: () => Words): Speaker & { unlock(): void } {
  let turn = 0;
  let now: Playing | null = null;

  function silence() {
    turn++;
    now?.stop();
    now = null;
  }

  async function say(lines: Line[]): Promise<void> {
    silence();
    const mine = turn;
    /** True when it was heard, or when nobody wants to hear it any more. */
    const hear = async (start: () => Playing) => {
      if (mine !== turn) return true;
      now = start();
      return now.ended;
    };

    let toned = false;
    for (const line of lines) {
      if (mine !== turn) return;
      if (line.say === 'nothing') await hear(() => quiet(line.seconds * 1000));
      const text = textOf(line, words());
      if (!text) continue;
      const wait = line.say === 'count' ? TO_FETCH_A_SECOND : TO_FETCH;
      const sound = await within(wait, soundOf(text, words().language), null);
      if (sound && (await hear(() => playSound(sound)))) continue;
      if (!toned) await hear(() => playSound(tone(TONE)));
      toned = true;
      await hear(() => quiet(timeFor(text)));
    }
  }

  return {
    say,
    silence,
    /** Call it first in the tap on Start or Continue. Otherwise iPhones stay silent. */
    unlock() {
      silence();
      now = playSound(tone(0));
    },
  };
}
