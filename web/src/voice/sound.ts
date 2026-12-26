import { type Playing, playing } from './playing';

const TO_LOAD = 1500;
const LONGEST = 40_000; // for a sound that does not know its own length

// One element for everything: an iPhone unlocks sound for each element apart, and only in a tap.
let element: HTMLAudioElement | undefined;
let address = '';

/** Plays bytes that are on the phone. Never an address on the internet: Safari asks for those in parts. */
export function playSound(sound: Blob, speed = 1): Playing {
  return playing((end, limit) => {
    element ??= new Audio();
    const audio = element;
    URL.revokeObjectURL(address);
    address = URL.createObjectURL(sound);

    limit(TO_LOAD, () => false);
    audio.onloadedmetadata = () => {
      const length = Number.isFinite(audio.duration) ? (audio.duration / speed) * 1000 : LONGEST;
      limit(length + 1000, () => true);
    };
    audio.onended = () => end(true);
    audio.onerror = () => end(false);
    audio.src = address;
    audio.defaultPlaybackRate = speed;
    audio.playbackRate = speed;
    audio.play().catch(() => end(false));
    return () => {
      audio.onloadedmetadata = null;
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
    };
  });
}

/** A short tone: for when there is no voice. With volume 0 it unlocks the sound of an iPhone. */
export function tone(volume: number): Blob {
  const RATE = 8000;
  const LENGTH = 1200; // 0.15 seconds
  const head = new DataView(new ArrayBuffer(44));
  const text = (at: number, letters: string) => {
    for (let index = 0; index < 4; index++) head.setUint8(at + index, letters.charCodeAt(index));
  };
  text(0, 'RIFF');
  head.setUint32(4, 36 + LENGTH, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  head.setUint32(16, 16, true);
  head.setUint16(20, 1, true); // plain samples
  head.setUint16(22, 1, true); // one channel
  head.setUint32(24, RATE, true);
  head.setUint32(28, RATE, true);
  head.setUint16(32, 1, true);
  head.setUint16(34, 8, true); // one byte each
  text(36, 'data');
  head.setUint32(40, LENGTH, true);
  const samples = Uint8Array.from({ length: LENGTH }, (_, index) => {
    const fade = Math.sin((Math.PI * index) / LENGTH);
    return 128 + 127 * volume * fade * Math.sin((2 * Math.PI * 660 * index) / RATE);
  });
  return new Blob([head, samples], { type: 'audio/wav' });
}
