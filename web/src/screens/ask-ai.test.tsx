/** Jessie with an AI behind her: what leaves the phone, when, and what becomes of the answer. */
import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Answer } from '../api/types';
import * as phone from '../db';
import { newId } from '../id';
import { answersOf } from '../text/answers';
import { type Reply, replyTo } from './answers';
import { askAi } from './ask-ai';
import { address, open, own, ready, session, tap, type } from './test-tools';

vi.mock('../figure/living', () => import('./test-figure'));
vi.mock('../db', { spy: true });

type Said = Awaited<ReturnType<typeof phone.askJessie>>;
/** An answer of the AI, or none. */
const ok = (answer: Partial<Answer>): Said => ({
  ok: true,
  data: {
    ...{ alarm: 'none', topic: 'none', part: 'none', exercises: [], language: 'en', say: '' },
    ...answer,
  },
});
const no = (status: number, code: Extract<Said, { ok: false }>['code']): Said => ({
  ...{ ok: false, status, code },
});
const IDEA = ok({ say: 'Good idea.' });
const AGREE = 'OK, I am 18 or older';

beforeEach(async () => {
  document.documentElement.dataset.ai = 'on';
  vi.mocked(phone.askJessie).mockReset().mockResolvedValue(IDEA);
  await phone.openPhone();
});
afterEach(() => {
  delete document.documentElement.dataset.ai;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const heard = () => vi.mocked(phone.askJessie).mock.calls.map(([question]) => question);
const card = () => screen.getByRole('dialog', { name: 'Jessie here' });
/** The newest question with its answer, as people see it. */
const newest = () => [...(card().querySelector('[data-reply]')?.children ?? [])].at(-2);
const see = (text: string) => waitFor(() => expect(newest()?.textContent).toContain(text));

async function call(page = '/progress') {
  const shown = open(page);
  await tap('Jessie here');
  await screen.findByText('How can I help?');
  return shown;
}
async function send(words: string) {
  await type('Your question', words);
  await tap('Ask');
}
/** Asks something, and says OK when she wants to know that first. */
async function ask(words: string, answer: Said = IDEA) {
  vi.mocked(phone.askJessie).mockResolvedValueOnce(answer);
  const before = heard().length;
  await send(words);
  await waitFor(() => {
    screen.queryByRole('button', { name: AGREE })?.click();
    expect(heard()).toHaveLength(before + 1);
  });
  await waitFor(() => expect(newest()?.getElementsByClassName('animate-think')).toHaveLength(0));
}

describe('before the first question leaves the phone', () => {
  it('she says what happens with it, once', async () => {
    await call();
    expect(screen.getByText(answersOf('en').ai.note)).toBeDefined();
    await send('can I do it twice');
    expect(card().textContent).toContain('I am an AI, not a doctor.');
    expect(screen.queryByLabelText('Your question')).toBeNull(); // one thing at a time
    expect(heard()).toEqual([]);
    await tap(AGREE);
    await see('Good idea.');
    await ask('and three times');
    expect(heard().map(({ words }) => words)).toEqual(['can I do it twice', 'and three times']);
  });

  it('she says in her own way that she thinks online. The page about privacy, one tap away, says more', async () => {
    await call();
    await send('can I do it twice');
    expect(card().textContent).toMatch(/I think online, with your question, plan and progress/);
    expect(card().textContent).not.toContain('service');
    await tap('Privacy', 'link');
    expect((await screen.findByRole('main')).textContent).toContain('The AI service');
  });

  it('somebody can say no, and is not asked again. The page about privacy has the way back', async () => {
    const shown = await call();
    await send('no sound');
    await tap('Answer without AI');
    await see('I hear nothing');
    await send('do you have plank');
    await see('I have this for you:');
    await tap('Back');
    expect(screen.getByText(answersOf('en').page.note)).toBeDefined();
    expect(heard()).toEqual([]);
    shown.unmount();
    open('/privacy');
    await tap('Let the AI answer me');
    await tap('Do not use the AI any more');
    await screen.findByRole('button', { name: 'Let the AI answer me' });
  });

  it('a choice that somebody taps has its ready answer, and nothing is sent without an AI', async () => {
    const shown = await call();
    await tap('It hurts');
    await see('Stop if the pain is sharp');
    await tap('Back');
    shown.unmount();
    delete document.documentElement.dataset.ai;
    await call();
    expect(screen.getByText(answersOf('en').page.note)).toBeDefined();
    await send('no sound');
    await see('I hear nothing');
    expect(heard()).toEqual([]);
  });
});

describe('a danger', () => {
  it('that the app knows is answered here before there is an OK, at once, and not sent', async () => {
    await call();
    await send('chest pain when I do the plank');
    await see('call an ambulance now');
    expect(heard()).toEqual([]);
  });

  it('that is none goes to the AI, when somebody says so', async () => {
    await call();
    await send('we had a blackout last night');
    await see('call an ambulance now');
    await tap('I meant something else');
    await tap(AGREE);
    await see('Good idea.');
    expect(heard()[0]?.words).toBe('we had a blackout last night');
    expect(card().textContent).not.toContain('ambulance');
  });

  it('is for the AI to see after an OK: it knows that a baby who fell asleep has not fallen', async () => {
    await call();
    await ask('hello');
    await ask('my baby finally fell asleep', ok({ say: 'Then we whisper.' }));
    await see('Then we whisper.');
    expect(card().textContent).not.toContain('fall');
  });

  it('has our text, and nothing beside it, when the AI does not answer', async () => {
    await call();
    await ask('hello');
    await ask('chest pain when I do the plank', no(0, 'no_internet'));
    await see('call an ambulance now');
    expect(card().textContent).not.toContain(answersOf('en').ai.offline);
  });

  it('does not wait long for the AI. What it says later still counts', async () => {
    vi.useFakeTimers();
    let come = (_: Said) => {};
    vi.mocked(phone.askJessie).mockReturnValue(new Promise((go) => (come = go)));
    const me = { language: 'en', list: [], sessions: [], goal: 1, today: '2026-12-26' } as const;
    const words = 'we had a blackout last night';
    const ready = replyTo(words, 'en');
    const shown: Reply[] = [];
    const asked = askAi(words, [], { ...me, list: [], sessions: [] }, ready, (reply) =>
      shown.push(reply),
    );
    await vi.advanceTimersByTimeAsync(4000);
    expect(shown).toEqual([ready]);
    come(IDEA);
    await asked;
    expect(shown.map(({ say }) => say)).toEqual([undefined, 'Good idea.']);
  });

  it('that only the AI sees has our text, and nothing beside it', async () => {
    await call();
    await ask('when I drink, it runs out of my mouth', ok({ alarm: 'urgent' }));
    await see('call an ambulance now');
    expect(screen.queryByText('I meant something else')).toBeNull();
    expect(within(card()).queryByRole('link')).toBeNull();
  });
});

describe('her answer', () => {
  it('stands alone, with nothing ready-made beside it, also about pain', async () => {
    await call();
    await ask('my shoulder is sore', ok({ say: 'Oh no, that is annoying.', topic: 'pain' }));
    await see('Oh no, that is annoying.');
    expect(newest()?.textContent).toBe('my shoulder is soreOh no, that is annoying.');
  });

  it('comes also to a choice that somebody taps', async () => {
    await call();
    await ask('hello');
    await tap('Back');
    await tap('It hurts');
    await see('Good idea.');
    expect(heard().at(-1)?.words).toBe('It hurts. What should I do?');
  });

  it('is in the language that somebody writes, and says so', async () => {
    await call();
    await ask('sheri', ok({ say: 'നാളെ കാണാം.', language: 'ml' }));
    await see('നാളെ കാണാം.');
    expect(newest()?.querySelector('[lang=ml]')?.textContent).toBe('നാളെ കാണാം.');
  });

  it('can have exercises, to take with one tap', async () => {
    await call();
    await ask('something for my back', ok({ say: 'This one.', exercises: ['cat-cow'] }));
    await tap('Add to my plan: Cat and cow');
    await waitFor(async () => expect(await phone.readList()).toHaveLength(1));
  });

  it('leads to a part of the body, or to where something can be done', async () => {
    await phone.addReady([ready('plank').id]);
    await call();
    await ask('something for my shoulder', ok({ say: 'Here.', part: 'shoulder' }));
    expect(screen.getByRole('link', { name: /^Shoulder/ }).getAttribute('href')).toBe(
      '/exercises?part=shoulder',
    );
    await ask('fewer times please', ok({ say: 'You can change that.', topic: 'change' }));
    await tap('My plan', 'link');
    expect(address()).toBe('/plan');
  });

  it('comes also when the card is shut, and is there until somebody goes back', async () => {
    let come = (_: Said) => {};
    vi.mocked(phone.askJessie).mockReturnValue(new Promise((go) => (come = go)));
    await call();
    await send('can I do it twice');
    await tap(AGREE);
    await waitFor(() => expect(heard()).toHaveLength(1));
    await send('and three times'); // one after the other: this one waits in the field
    expect((screen.getByLabelText('Your question') as HTMLInputElement).value).toBe(
      'and three times',
    );
    await tap('Close');
    await act(async () => come(IDEA));
    await tap('Jessie here');
    await see('Good idea.');
    await tap('Back');
    expect(screen.getByText('How can I help?')).toBeDefined();
  });
});

it('comes down when the keyboard goes, also while she asks for the OK', async () => {
  const view = Object.assign(new EventTarget(), { offsetTop: 0, height: window.innerHeight });
  vi.stubGlobal('visualViewport', view);
  const keyboard = (high: number) => {
    view.height = window.innerHeight - high;
    view.dispatchEvent(new Event('resize'));
  };
  const covered = () => card().style.getPropertyValue('--covered');
  await call();
  keyboard(300);
  await send('hi'); // the field goes, and the keyboard with it
  expect(covered()).toBe('300px');
  keyboard(0);
  expect(covered()).toBe('0px');
});

describe('without an answer', () => {
  it.each([
    [no(429, 'too_many'), 'enough'],
    [no(503, 'resting'), 'resting'],
    [no(422, 'invalid'), 'resting'],
    [no(0, 'no_internet'), 'offline'],
  ] as const)('of the AI she has a ready one, and says why: %o', async (answer, why) => {
    await call();
    await ask('no sound', answer);
    await see(answersOf('en').ai[why]);
    await see('I hear nothing');
  });
});

describe('what the AI hears', () => {
  it('is the plan and what was counted, and never who it is', async () => {
    await phone.saveMe({ name: 'Asha', daily_goal: 2, language: 'id' });
    await phone.addReady([ready('cat-cow').id]);
    const mine = await own('Wrist curl');
    const start = new Date(Date.now() - 60_000).toISOString();
    await phone.saveSession(newId(), {
      ...{ started_at: start, ended_at: start, utc_offset_minutes: 0, status: 'stopped' },
      daily_goal: 2,
      items: [{ workout_id: mine, name: 'x', target_reps: 20, hold_seconds: 5, done_reps: 5 }],
    });
    await session(8, 20, { goal: 2 });
    open('/progress');
    await tap('Jessie here');
    await type('Pertanyaan Anda', 'halo');
    await tap('Tanya');
    await tap('OK, usia saya 18 tahun ke atas');
    await waitFor(() => expect(heard()).toHaveLength(1));
    const [question] = heard();
    expect(question).toMatchObject({ language: 'id', words: 'halo', before: [] });
    expect(question?.plan.map(({ name, done, wanted }) => [name, done, wanted])).toEqual([
      ['Gerakan kucing dan sapi', 0, 0],
      ['Wrist curl', 5, 20],
    ]);
    expect(question?.counted).toMatchObject({
      ...{ daily_goal: 2, days_since_last: 0, days_in_a_row: 1, all_days: 2 },
      ...{ week_days: 1, week_before_days: 1, week_before_average: 50, month_days: 2 },
    });
    expect(JSON.stringify(question)).not.toContain('Asha');
  });

  it('has nothing counted for somebody new, and the questions before', async () => {
    await call();
    await ask('one for my knee', ok({ say: 'This one.', exercises: ['quad-set'] }));
    await ask('how often', ok({ say: 'Once a day.', topic: 'often' }));
    await ask('ok');
    const last = heard().at(-1);
    expect([last?.plan, last?.counted]).toEqual([[], null]);
    expect(last?.before).toEqual([
      {
        words: 'one for my knee',
        answer: {
          ...{ alarm: 'none', topic: 'none', part: 'none' },
          ...{ exercises: ['quad-set'], language: 'en', say: 'This one.' },
        },
      },
      {
        words: 'how often',
        answer: {
          ...{ alarm: 'none', topic: 'often', part: 'none' },
          ...{ exercises: [], language: 'en', say: 'Once a day.' },
        },
      },
    ]);
  });
});
