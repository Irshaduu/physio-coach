/**
 * A phone with a sound and a voice, for the tests of the coach's voice. Its time stands still. A
 * test that uses it also needs vi.mock with { spy: true } for ./clips and ../db.
 */
import { afterEach, beforeEach, vi } from 'vitest';
import * as db from '../db';
import type { Line } from '../engine';
import * as clips from './clips';
import { createVoice, type Manner } from './index';

export const HOLD: Line[] = [{ say: 'phrase', id: 'hold' }];
export const REP: Line[] = [
  { say: 'phrase', id: 'rep' },
  { say: 'number', n: 3 },
];
export const NAME: Line[] = [{ say: 'name', workout_id: 'mine' }];

/** The one <audio> element. Its behaviour is set by each test. */
export class FakeAudio {
  static made: FakeAudio[] = [];
  static works: 'plays' | 'refuses' | 'hangs' = 'plays';
  static seconds = 0.8;
  duration = FakeAudio.seconds;
  src = '';
  playbackRate = 1;
  defaultPlaybackRate = 1;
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
    this.duration = FakeAudio.seconds;
    this.onloadedmetadata?.();
    const ms = (this.duration / this.playbackRate) * 1000;
    this.timer = setTimeout(() => this.onended?.(), ms);
  }
  pause() {
    clearTimeout(this.timer);
  }
}

/** The phone's own voice. */
export const speech = {
  works: 'speaks' as 'speaks' | 'fails' | 'hangs',
  voices: [] as { lang: string; name: string; localService: boolean }[],
  begins: 50,
  lasts: 450,
  said: [] as SpeechSynthesisUtterance[],
  speaking: false,
  pending: false,
  getVoices: () => speech.voices,
  speak(words: SpeechSynthesisUtterance) {
    if (!words.text) return;
    speech.said.push(words);
    if (speech.works === 'hangs') return;
    if (speech.works === 'fails') return void setTimeout(() => words.onerror?.({} as never), 10);
    setTimeout(() => words.onstart?.({} as never), speech.begins);
    setTimeout(() => words.onend?.({} as never), speech.begins + speech.lasts);
  },
  cancel: vi.fn(),
};

export const sounds = new Map<string, string>(); // blob address → what it holds
export const manner = {} as Manner;
export const voice = () => createVoice(async () => ({ ...manner }));
export function hasVoices(...languages: string[]) {
  speech.voices = languages.map((lang) => ({ lang, name: `voice ${lang}`, localService: true }));
}
export const player = () => FakeAudio.made[0] as FakeAudio;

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
    sounds.set(address, (blob as Blob).type || 'clip');
    return address;
  });
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('speechSynthesis', speech);
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(public text: string) {}
    },
  );
  FakeAudio.works = 'plays';
  FakeAudio.seconds = 0.8;
  if (FakeAudio.made[0]) player().played = [];
  speech.works = 'speaks';
  hasVoices('en-GB', 'ml-IN');
  speech.begins = 50;
  speech.lasts = 450;
  speech.said = [];
  vi.spyOn(clips, 'fixedClip').mockImplementation(async () => new ArrayBuffer(8));
  vi.spyOn(db, 'readClip').mockImplementation(async () => new ArrayBuffer(8));
  const mine = { name: 'Curl', description: '', body_part: null };
  Object.assign(manner, {
    language: 'en',
    voice: null,
    speed: 1,
    person: 'Asha',
    items: [{ workout_id: 'mine', ...mine, reps: 1, hold_seconds: 1, rest_seconds: 0 }],
  });
  voice().unlock();
  if (FakeAudio.made[0]) player().played = [];
  speech.cancel.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
