/**
 * A phone with a sound, for the tests of the coach's voice. Its time stands still. A test that uses
 * it also needs vi.mock with { spy: true } for ./clips.
 */
import { afterEach, beforeEach, vi } from 'vitest';
import type { Line } from '../engine';
import * as clips from './clips';
import { createVoice } from './index';
import { lines } from './lines';
import type { Words } from './text';

export const HOLD: Line[] = [{ say: 'phrase', phrase: lines.hold }];
export const TWO: Line[] = [
  { say: 'exercise', n: 3 },
  { say: 'time', n: 1 },
];

/** The one <audio> element. Its behaviour is set by each test. */
export class FakeAudio {
  static made: FakeAudio[] = [];
  static works: 'plays' | 'refuses' | 'hangs' = 'plays';
  duration = 0.8;
  src = '';
  played: string[] = [];
  onloadedmetadata: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  timer: ReturnType<typeof setTimeout> | undefined;
  constructor() {
    FakeAudio.made.push(this);
  }
  async play() {
    clearTimeout(this.timer); // a new address ends the old sound
    if (FakeAudio.works === 'refuses') throw new Error('NotAllowedError');
    if (FakeAudio.works === 'hangs') return;
    this.played.push(sounds.get(this.src) ?? '');
    this.duration = 0.8;
    this.onloadedmetadata?.();
    this.timer = setTimeout(() => this.onended?.(), this.duration * 1000);
  }
  pause() {
    clearTimeout(this.timer);
  }
}

export const sounds = new Map<string, string>(); // blob address → what it holds
export const words = {} as Words;
export const voice = () => createVoice(() => words);
export const player = () => FakeAudio.made[0] as FakeAudio;
export const mp3 = () => new Blob(['x'], { type: 'audio/mpeg' });

/** How long it took until `say` ended. */
export async function time(said: Promise<void>, wait = 60_000): Promise<number> {
  const start = Date.now();
  let end = -1;
  void said.then(() => {
    end = Date.now() - start;
  });
  await vi.advanceTimersByTimeAsync(wait);
  return end;
}

beforeEach(() => {
  vi.useFakeTimers();
  sounds.clear();
  let count = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    const address = `blob:${++count}`;
    sounds.set(address, (blob as Blob).type);
    return address;
  });
  vi.stubGlobal('Audio', FakeAudio);
  FakeAudio.works = 'plays';
  vi.spyOn(clips, 'soundOf').mockImplementation(async () => mp3());
  Object.assign(words, { language: 'en', items: [] });
  voice().unlock();
  if (FakeAudio.made[0]) player().played = [];
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
