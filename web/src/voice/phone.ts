import type { Language } from '../text';
import { type Playing, playing } from './playing';
import { timeFor } from './text';

const TO_BEGIN = 2000;
const MUTE_FOR = 60_000;
const NICE = /natural|neural|google|samantha|daniel|karen/i;

export type PhoneVoice = { language: Language; voice: string | null; speed: number };

let misses = 0; // how many lines in a row did not even begin
let mutedUntil = 0;
let onlyLocal = false; // a voice from the internet has failed
let speaking: SpeechSynthesisUtterance | null = null; // some browsers forget one that nobody holds

/** The phone's own voice. Null when it has none for this language, or when it does not answer. */
export function phoneVoice(text: string, manner: PhoneVoice): Playing | null {
  const speech = window.speechSynthesis;
  if (!speech || Date.now() < mutedUntil) return null;
  const all = speech.getVoices();
  const chosen = choose(all, manner);
  // An empty list can mean that the phone has not read it yet. English then works all the same.
  if (!chosen && (all.length || manner.language !== 'en')) return null;

  const hush = () => {
    if (speech.speaking || speech.pending) speech.cancel();
  };
  return playing((end, limit) => {
    const words = new SpeechSynthesisUtterance(text);
    speaking = words;
    words.lang = chosen?.lang ?? 'en-US';
    if (chosen) words.voice = chosen;
    words.rate = manner.speed;
    const longest = timeFor(text, manner.speed) + TO_BEGIN;
    limit(longest, () => {
      onlyLocal = true;
      if (++misses > 1) mutedUntil = Date.now() + MUTE_FOR;
      return false;
    });
    words.onstart = () => {
      misses = 0;
      limit(longest, () => true);
    };
    words.onend = () => end(true);
    words.onerror = () => {
      onlyLocal = true;
      end(false);
    };
    hush();
    speech.speak(words);
    return () => {
      words.onstart = null;
      words.onend = null;
      words.onerror = null;
      if (speaking === words) speaking = null;
      hush();
    };
  });
}

/** iPhones let the voice speak only after it was used in a tap. */
export function unlockPhoneVoice(): void {
  misses = 0;
  mutedUntil = 0;
  onlyLocal = false;
  window.speechSynthesis?.getVoices(); // so that the phone starts reading its list
  window.speechSynthesis?.speak(new SpeechSynthesisUtterance(''));
}

/** The user's choice, or a nice one. Some voices need the internet: not when that has failed. */
function choose(all: SpeechSynthesisVoice[], { language, voice }: PhoneVoice) {
  const fitting = all.filter((each) => each.lang.toLowerCase().startsWith(language));
  const local = onlyLocal || !navigator.onLine ? fitting.filter((each) => each.localService) : [];
  const usable = local.length ? local : fitting;
  return (
    usable.find((each) => each.name === voice) ??
    usable.find((each) => NICE.test(each.name)) ??
    usable[0]
  );
}
