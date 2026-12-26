import type { Language } from '../text';
import { type Playing, playing } from './playing';

const WORDS_A_SECOND = 2.5;
const NICE = /natural|neural|google|samantha|daniel|karen/i;

export type PhoneVoice = { language: Language; voice: string | null; speed: number };

let deaf = false; // it was asked to speak and did not even begin
let speaking: SpeechSynthesisUtterance | null = null; // some browsers forget one that nobody holds

/** The phone's own voice. Null when it has none for this language. */
export function phoneVoice(text: string, { language, voice, speed }: PhoneVoice): Playing | null {
  const speech = window.speechSynthesis;
  if (!speech || deaf) return null;
  const all = speech.getVoices();
  const fitting = all.filter((each) => each.lang.toLowerCase().startsWith(language));
  const chosen =
    fitting.find((each) => each.name === voice) ??
    fitting.find((each) => NICE.test(each.name)) ??
    fitting[0];
  // An empty list can mean that the phone has not read it yet. English then works all the same.
  if (!chosen && (all.length || language !== 'en')) return null;

  const hush = () => {
    if (speech.speaking || speech.pending) speech.cancel();
  };
  return playing((end, limit) => {
    const words = new SpeechSynthesisUtterance(text);
    speaking = words;
    words.lang = chosen?.lang ?? 'en-US';
    if (chosen) words.voice = chosen;
    words.rate = speed;
    let began = false;
    words.onstart = () => {
      began = true;
    };
    words.onend = () => end(true);
    words.onerror = () => end(false);
    limit((text.split(' ').length / WORDS_A_SECOND / speed) * 1000 + 2000, () => {
      deaf = !began;
      return began;
    });
    hush();
    speech.speak(words);
    return () => {
      words.onend = null;
      words.onerror = null;
      if (speaking === words) speaking = null;
      hush();
    };
  });
}

/** iPhones let the voice speak only after it was used in a tap. */
export function unlockPhoneVoice(): void {
  deaf = false;
  window.speechSynthesis?.getVoices(); // so that the phone starts reading its list
  window.speechSynthesis?.speak(new SpeechSynthesisUtterance(''));
}
