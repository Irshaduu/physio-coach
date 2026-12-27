import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as db from '../db';
import type { Line } from '../engine';
import * as clips from './clips';
import { type Manner, wholeText } from './index';
import { lines } from './lines';
import {
  FakeAudio,
  HOLD,
  hasVoices,
  manner,
  NAME,
  player,
  REP,
  speech,
  time,
  voice,
} from './test-phone';

vi.mock('./clips', { spy: true });
vi.mock('../db', { spy: true });

describe('Malayalam', () => {
  beforeEach(() => {
    Object.assign(manner, { language: 'ml' });
  });

  it('plays one clip after the other through one element, faster when asked', async () => {
    const coach = voice();
    expect(await time(coach.say(REP))).toBe(1600);
    Object.assign(manner, { speed: 2 });
    expect(await time(coach.say(REP))).toBe(800);
    expect(vi.mocked(clips.fixedClip).mock.calls.map(([text]) => text)).toEqual([
      lines.rep.ml,
      '3',
      lines.rep.ml,
      '3',
    ]);
    expect(FakeAudio.made).toHaveLength(1);
    expect(speech.said).toEqual([]);
  });

  it('reads the clip of an own workout from the phone', async () => {
    await time(voice().say([{ say: 'person' }, ...NAME]));
    expect(vi.mocked(db.readClip).mock.calls).toEqual([
      ['me', 'person'],
      ['mine', 'name'],
    ]);
    expect(player().played).toHaveLength(2);
  });

  it('falls back to the phone’s Malayalam voice, then to one tone', async () => {
    vi.mocked(db.readClip).mockResolvedValue(null);
    await time(voice().say(NAME));
    expect(speech.said.map((words) => words.text)).toEqual(['Curl']);
    hasVoices('en-GB');
    await time(voice().say([{ say: 'person' }, ...NAME]));
    expect(speech.said).toHaveLength(1);
    expect(player().played).toEqual(['audio/wav']);
  });

  it('ends when a clip never loads, never plays, or is refused', async () => {
    hasVoices();
    vi.mocked(clips.fixedClip).mockReturnValueOnce(new Promise(() => {}));
    expect(await time(voice().say(HOLD))).toBe(1500 + 1200);
    vi.mocked(clips.fixedClip).mockRejectedValueOnce(new Error('no internet'));
    expect(await time(voice().say(HOLD))).toBe(1200);
    FakeAudio.works = 'hangs';
    expect(await time(voice().say(HOLD))).toBe(3400); // the clip and the tone, 1.5 s each, and time to read
  });

  it('leaves time to read the line when nothing can be heard at all', async () => {
    hasVoices();
    FakeAudio.works = 'refuses';
    expect(await time(voice().say(HOLD))).toBe(400); // one word
    const coach = voice();
    const said = coach.say([{ say: 'phrase', id: 'safety' }]);
    await vi.advanceTimersByTimeAsync(1000);
    coach.silence();
    expect(await time(said)).toBe(0);
  });

  it('tells the browser that a clip is an mp3', async () => {
    await time(voice().say(HOLD));
    expect(player().played).toEqual(['audio/mpeg']);
  });

  it('ends a clip one second after its length at the latest', async () => {
    vi.spyOn(FakeAudio.prototype, 'play').mockImplementation(async function (this: FakeAudio) {
      clearTimeout(this.timer);
      this.duration = 3;
      this.onloadedmetadata?.();
    });
    Object.assign(manner, { speed: 1.5 });
    expect(await time(voice().say(HOLD))).toBe(3000);
  });
});

describe('silence', () => {
  it('ends the sound at once, and nothing takes its place', async () => {
    Object.assign(manner, { language: 'ml' });
    const coach = voice();
    const said = coach.say([...HOLD, ...REP]);
    await vi.advanceTimersByTimeAsync(100);
    expect(player().played).toHaveLength(1);
    coach.silence();
    expect(await time(said)).toBe(0);
    expect(player().played).toHaveLength(1);
    expect(speech.said).toEqual([]);
  });

  it('also reaches a line that is still loading', async () => {
    Object.assign(manner, { language: 'ml' });
    let arrive = (_: ArrayBuffer) => {};
    vi.mocked(clips.fixedClip).mockReturnValueOnce(
      new Promise((resolve) => {
        arrive = resolve;
      }),
    );
    const coach = voice();
    void coach.say(HOLD);
    await vi.advanceTimersByTimeAsync(100);
    const next = coach.say([{ say: 'number', n: 1 }]);
    arrive(new ArrayBuffer(8)); // too late
    await time(next);
    expect(player().played).toHaveLength(1);
  });

  it('stops the phone’s voice, which then answers to nobody', async () => {
    const coach = voice();
    void coach.say(HOLD);
    await vi.advanceTimersByTimeAsync(100);
    speech.speaking = true;
    const next = coach.say(REP);
    speech.speaking = false;
    expect(speech.cancel).toHaveBeenCalled();
    expect(await time(next)).toBe(500);
    expect(player().played).toEqual([]);
  });
});

it('says and shows whole lines', () => {
  const whole = (say: Line[], change: Partial<Manner> = {}) =>
    wholeText(say, { ...manner, ...change });
  const intro: Line[] = [
    { say: 'person' },
    { say: 'phrase', id: 'workout' },
    { say: 'number', n: 2 },
    ...NAME,
  ];
  expect(whole(intro)).toBe('Asha. Exercise 2. Curl');
  expect(whole(intro, { person: '' })).toBe('Exercise 2. Curl');
  expect(whole([{ say: 'phrase', id: 'rest' }, { say: 'phrase', id: 'next_up' }, ...NAME])).toBe(
    'Take a short rest. Next up: Curl',
  );
  const ready = db.READY[0] as (typeof db.READY)[number];
  const quad: Line[] = [{ say: 'name', workout_id: ready.id }];
  expect(whole(quad, { language: 'ml' })).toBe(ready.name_ml);
});
