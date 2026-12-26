import { describe, expect, it, vi } from 'vitest';
import { HOLD, hasVoices, manner, player, REP, speech, time, voice } from './test-phone';

vi.mock('./clips', { spy: true });
vi.mock('../db', { spy: true });

describe('the phone’s own voice', () => {
  it('is spoken by the phone, all pieces as one text', async () => {
    expect(await time(voice().say(REP))).toBe(500);
    expect(speech.said.map((words) => words.text)).toEqual(['Rep 3']);
  });

  it('uses the chosen voice and speed, read again at every line', async () => {
    hasVoices('en-GB', 'en-IN');
    const coach = voice();
    await time(coach.say(HOLD));
    Object.assign(manner, { voice: 'voice en-IN', speed: 1.5 });
    await time(coach.say(HOLD));
    expect(speech.said.map((words) => [words.voice?.name, words.rate])).toEqual([
      ['voice en-GB', 1],
      ['voice en-IN', 1.5],
    ]);
  });

  it('is a tone when the voice fails', async () => {
    speech.works = 'fails';
    expect(await time(voice().say(HOLD))).toBe(10 + 800 + 400); // the tone, and time to read one word
    expect(player().played).toEqual(['audio/wav']);
  });

  it('is a tone when the phone has no voice at all', async () => {
    vi.stubGlobal('speechSynthesis', undefined);
    expect(await time(voice().say(HOLD))).toBe(1200);
    hasVoices('fr-FR');
    vi.stubGlobal('speechSynthesis', speech);
    expect(await time(voice().say(HOLD))).toBe(1200);
    expect(player().played).toHaveLength(2);
  });

  it('is given up for a minute when it does not begin twice in a row', async () => {
    const coach = voice();
    speech.works = 'hangs';
    const missed = 400 + 2000 + 1200; // one word, time to begin, a tone and time to read
    expect(await time(coach.say(HOLD))).toBe(missed);
    speech.works = 'speaks'; // it had only been waking up
    expect(await time(coach.say(HOLD))).toBe(500);

    speech.works = 'hangs';
    expect(await time(coach.say(HOLD), 5000)).toBe(missed);
    expect(await time(coach.say(HOLD), 5000)).toBe(missed);
    expect(await time(coach.say(HOLD), 5000)).toBe(1200);
    expect(speech.said).toHaveLength(4);
    speech.works = 'speaks';
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await time(coach.say(HOLD))).toBe(500);
  });

  it('is tried again at once after a tap', async () => {
    const coach = voice();
    speech.works = 'hangs';
    await time(coach.say(HOLD), 5000);
    await time(coach.say(HOLD), 5000);
    coach.unlock();
    speech.works = 'speaks';
    expect(await time(coach.say(HOLD))).toBe(500);
  });

  it('is not cut off because it began late', async () => {
    speech.begins = 2000;
    speech.lasts = 3500; // four words, and two seconds more
    expect(await time(voice().say([{ say: 'phrase', id: 'last_relax' }]))).toBe(5500);
  });

  it('has its time for a description of several lines', async () => {
    const description = Array(12).fill('Slowly').join('\n');
    Object.assign(manner.items[0] ?? {}, { description });
    speech.lasts = 4500;
    expect(await time(voice().say([{ say: 'description', workout_id: 'mine' }]))).toBe(4550);
  });

  it('comes from the phone itself when a voice from the internet fails, or offline', async () => {
    speech.voices = [
      { lang: 'en-US', name: 'Google US English', localService: false },
      { lang: 'en-US', name: 'Microsoft David', localService: true },
    ];
    const names = () => speech.said.map((words) => words.voice?.name);
    const coach = voice();
    speech.works = 'fails';
    await time(coach.say(HOLD));
    await time(coach.say(HOLD));
    expect(names()).toEqual(['Google US English', 'Microsoft David']);
    coach.unlock();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await time(coach.say(HOLD));
    expect(names().at(-1)).toBe('Microsoft David');
  });
});
