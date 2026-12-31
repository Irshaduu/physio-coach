import { describe, expect, it, vi } from 'vitest';
import { READY } from '../db';
import { words as en } from '../text/en';
import { words as ml } from '../text/ml';
import { fetchLanguage } from '../text/texts';
import * as clips from './clips';
import { textOf } from './index';
import { FakeAudio, HOLD, mp3, player, TWO, time, voice, words } from './test-phone';

vi.mock('./clips', { spy: true });

const asked = () => vi.mocked(clips.soundOf).mock.calls;

describe('the voice', () => {
  it.each(['en', 'ml'] as const)(
    'plays one sound after the other through one element: %s',
    async (language) => {
      Object.assign(words, { language });
      expect(await time(voice().say(TWO))).toBe(1600);
      expect(asked()).toEqual(TWO.map((line) => [textOf(line, words), language]));
      expect(FakeAudio.made).toHaveLength(1);
      expect(player().played).toEqual(['audio/mpeg', 'audio/mpeg']);
    },
  );

  it('says nothing for a while when it is asked to', async () => {
    expect(await time(voice().say([...HOLD, { say: 'nothing', seconds: 3 }, ...HOLD]))).toBe(4600);
    expect(asked()).toHaveLength(2);
  });

  it('gives one soft tone for a missing sound, and time to read the text', async () => {
    vi.mocked(clips.soundOf).mockRejectedValue(new Error('no internet'));
    // The tone, then "Exercise 3." and "Number 1.", two words each.
    expect(await time(voice().say(TWO))).toBe(800 + 800 + 800);
    expect(player().played).toEqual(['audio/wav']);
  });

  it('ends when a sound never loads, never plays, or is refused', async () => {
    vi.mocked(clips.soundOf).mockReturnValueOnce(new Promise(() => {}));
    expect(await time(voice().say(HOLD))).toBe(1500 + 800 + 400);
    FakeAudio.works = 'hangs';
    expect(await time(voice().say(HOLD))).toBe(3400); // the sound and the tone, 1.5 s each, and time to read
    FakeAudio.works = 'refuses';
    expect(await time(voice().say(HOLD))).toBe(400); // one word
  });

  it('gives each second of a hold its tone in time when no sound comes', async () => {
    vi.mocked(clips.soundOf).mockReturnValue(new Promise(() => {}));
    const coach = voice();
    for (const n of [1, 2, 3]) {
      void coach.say([{ say: 'count', n }]);
      await vi.advanceTimersByTimeAsync(1000);
    }
    expect(player().played).toEqual(['audio/wav', 'audio/wav', 'audio/wav']);
  });

  it('ends a sound one second after its length at the latest', async () => {
    vi.spyOn(FakeAudio.prototype, 'play').mockImplementation(async function (this: FakeAudio) {
      clearTimeout(this.timer);
      this.duration = 2;
      this.onloadedmetadata?.();
    });
    expect(await time(voice().say(HOLD))).toBe(3000);
  });
});

describe('silence', () => {
  it('ends the sound at once, and nothing takes its place', async () => {
    const coach = voice();
    const said = coach.say([...HOLD, ...TWO]);
    await vi.advanceTimersByTimeAsync(100);
    expect(player().played).toHaveLength(1);
    coach.silence();
    expect(await time(said)).toBe(0);
    expect(player().played).toHaveLength(1);
  });

  it('also reaches a line that is still loading', async () => {
    let arrive = (_: Blob) => {};
    vi.mocked(clips.soundOf).mockReturnValueOnce(
      new Promise((resolve) => {
        arrive = resolve;
      }),
    );
    const coach = voice();
    void coach.say(HOLD);
    await vi.advanceTimersByTimeAsync(100);
    const next = coach.say([{ say: 'count', n: 1 }]);
    arrive(mp3()); // too late
    await time(next);
    expect(player().played).toHaveLength(1);
  });

  it('ends the time to read as well', async () => {
    vi.mocked(clips.soundOf).mockRejectedValue(new Error('no internet'));
    const coach = voice();
    const said = coach.say([{ say: 'phrase', phrase: 'safety' }]);
    await vi.advanceTimersByTimeAsync(2000);
    coach.silence();
    expect(await time(said)).toBe(0);
  });
});

it('knows what each line says, in every language', async () => {
  await fetchLanguage('ml');
  const quad = READY[0] as (typeof READY)[number];
  const [english, malayalam] = [en, ml].map((each) => Object.values(each.library.exercises)[0]);
  const mine = { workout_id: 'mine', name: 'Curl', description: 'Slowly', body_part: null };
  const items = [{ ...mine, reps: 1, hold_seconds: 1, rest_seconds: 0 }];
  const says = (line: Parameters<typeof textOf>[0]) =>
    (['en', 'ml'] as const).map((language) => textOf(line, { language, items }));
  expect(says({ say: 'phrase', phrase: 'hold' })).toEqual(['Hold.', 'പിടിക്കൂ.']);
  expect(says({ say: 'exercise', n: 2 })).toEqual(['Exercise 2.', 'വ്യായാമം 2.']);
  expect(says({ say: 'exercise', n: 21 })).toEqual([en.coach.lines.next, ml.coach.lines.next]);
  expect(says({ say: 'time', n: 7 })).toEqual(['Number 7.', 'ഏഴാമത്തേത്.']);
  expect(says({ say: 'count', n: 7 })).toEqual(['Seven', 'ഏഴ്']);
  expect(says({ say: 'count', n: 120 })).toEqual(['One twenty', 'നൂറ്റിയിരുപത്']);
  expect(says({ say: 'name', workout_id: quad.id })).toEqual([english?.name, malayalam?.name]);
  expect(says({ say: 'description', workout_id: quad.id })).toEqual([
    english?.description,
    malayalam?.description,
  ]);
  expect(says({ say: 'name', workout_id: 'mine' })).toEqual(['Curl', 'Curl']); // for the screen
});
