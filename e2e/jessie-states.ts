import { expect } from '@playwright/test';
import {
  answers,
  exercise,
  type Language,
  type Phone,
  phone,
  type State,
  type Tools,
  wordOf,
} from './phone';

/** As much as she is allowed to say, in each language. */
const LONG: Record<Language, string> = {
  en: 'Oh no, stairs every morning and then the knee complains, that is no fun at all. Take one step at a time and hold on to the rail for some days. These two are done lying down, so the knee can rest while the leg stays strong.',
  ml: 'അയ്യോ, എന്നും രാവിലെ പടി കയറുമ്പോൾ മുട്ട് വേദനിക്കുന്നത് കഷ്ടം തന്നെ. കുറച്ചു ദിവസം കൈവരിയിൽ പിടിച്ച് ഓരോ പടിയായി പതുക്കെ കയറൂ. ഇത് രണ്ടും കിടന്നുകൊണ്ട് ചെയ്യാം, അപ്പോൾ മുട്ടിന് ഭാരം വരില്ല, കാലിന് ബലവും കിട്ടും.',
  id: 'Aduh, tiap pagi naik tangga lalu lututnya protes, pasti tidak enak. Untuk beberapa hari, naiklah satu-satu sambil pegangan. Dua latihan ini dilakukan sambil berbaring, jadi lututnya bisa istirahat dan kakinya tetap kuat.',
};
const NOTHING = {
  ...{ alarm: 'none', topic: 'none', part: 'none', exercises: [] },
  ...{ language: 'en', say: '' },
};

/** Jessie's card, with each kind of answer, and the page with all questions. */
export const JESSIE_STATES: State[] = [
  {
    name: 'jessie, the AI asks first',
    main: ['shut', 'back', 'ai_yes', 'ai_no'],
    open: async (at) => {
      await ask(at, LONG[at.language].slice(0, 40), { ready: 2, ai: 'asks' });
      await expect(at.page.getByRole('button', { name: wordOf(at.text, 'ai_yes') })).toBeVisible();
    },
  },
  {
    name: 'jessie, the AI thinks',
    main: ['shut', 'back'],
    open: async (at) => {
      await askAi(at, null);
      await expect(at.page.getByRole('status')).toHaveText(at.text.please_wait);
    },
  },
  {
    name: 'jessie, the AI about pain',
    main: ['shut', 'back'],
    open: async (at) => {
      const exercises = ['quad-set', 'heel-slide'];
      const say = LONG[at.language];
      await askAi(at, { ...NOTHING, topic: 'pain', exercises, say });
      await expect(at.page.getByRole('status')).toContainText(say);
      await askAi(at, { ...NOTHING, topic: 'change', say: say.slice(0, 60) }, true);
      await expect(at.page.getByRole('status')).toContainText(say.slice(0, 60));
    },
  },
  {
    name: 'jessie, the AI sees a danger',
    main: ['shut', 'back'],
    open: async (at) => {
      await askAi(at, { ...NOTHING, alarm: 'doctor' });
      const { question } = answers[at.language].body.doctor;
      await expect(at.page.getByRole('dialog').getByRole('heading')).toHaveText(question);
    },
  },
  {
    name: 'jessie, no AI for today',
    main: ['shut', 'back', 'welcome_own'],
    open: async (at) => {
      await askAi(at, 429);
      await expect(at.page.getByText(answers[at.language].ai.enough)).toBeVisible();
    },
  },
  {
    name: 'privacy, with an AI',
    open: async (at) => {
      await phone(at, '/privacy', { ai: 'may' });
      const name = answers[at.language].ai.stop;
      await expect(at.page.getByRole('button', { name })).toBeVisible();
    },
  },
  {
    name: 'jessie',
    main: ['shut', 'all_questions'],
    open: async (at) => {
      await call(at);
      await expect(at.page.getByText(answers[at.language].short.often)).toBeVisible();
    },
  },
  {
    name: 'jessie, without a plan',
    main: ['shut', 'all_questions'],
    open: async (at) => {
      await call(at, {});
      await expect(at.page.getByText(answers[at.language].short.which)).toBeVisible();
    },
  },
  {
    name: 'jessie, a long answer',
    main: ['shut', 'back'],
    open: async (at) => {
      const { question, more = '' } = answers[at.language].app.password; // the longest one about the app
      await ask(at, question);
      await at.page.getByRole('button', { name: answers[at.language].page.more }).click();
      await expect(at.page.getByText(more.slice(0, 12))).toBeVisible();
    },
  },
  {
    name: 'jessie, pain in a part of the body',
    main: ['shut', 'back'],
    open: async (at) => {
      const { question } = answers[at.language].body.pain;
      await ask(at, `${question} ${{ en: 'Knee', ml: 'മുട്ട്', id: 'Lutut' }[at.language]}`);
      await expect(at.page.locator('dialog a[href="/exercises?part=knee"]')).toBeVisible();
    },
  },
  {
    name: 'jessie, danger',
    main: ['shut', 'back'],
    open: async (at) => {
      const { question } = answers[at.language].body.urgent;
      await ask(at, question);
      await expect(at.page.getByRole('dialog').getByRole('heading')).toHaveText(question);
    },
  },
  {
    name: 'jessie, many exercises',
    main: ['shut', 'back'],
    open: async (at) => {
      await ask(at, at.text.need.towel);
      const last = at.page.locator(`dialog a[href="/exercises/${exercise('towel-twist').id}"]`);
      await expect(last).toBeVisible();
    },
  },
  {
    name: 'jessie, nothing found',
    main: ['shut', 'back', 'welcome_own'],
    open: async (at) => {
      await ask(at, 'xyz');
      const said = answers[at.language].page.none.replace('\n', ' ');
      await expect(at.page.getByRole('status')).toHaveText(said);
    },
  },
  {
    name: 'jessie, the answers do not come',
    main: ['shut', 'try_again'],
    open: async (at) => {
      await at.page.route('**/assets/ask-*.js', (route) => route.abort());
      await phone(at, '/progress');
      await at.page.getByRole('button', { name: at.text.jessie_here }).click();
      await expect(at.page.getByRole('alert')).toBeVisible();
    },
  },
  {
    name: 'ask',
    open: async (at) => {
      await phone(at, '/ask', { ready: 2 });
      await expect(at.page.getByText(answers[at.language].app.begin.question)).toBeVisible();
    },
  },
  {
    name: 'ask, a question opened',
    open: async (at) => {
      const { question, answer } = answers[at.language].app.password;
      await phone(at, '/ask');
      await at.page.getByText(question).click();
      await expect(at.page.getByText(answer.slice(0, 12))).toBeVisible();
    },
  },
];

async function call(at: Tools, has: Phone = { ready: 2 }) {
  await phone(at, '/progress', has);
  await at.page.getByRole('button', { name: at.text.jessie_here }).click();
  await expect(at.page.getByText(answers[at.language].page.help)).toBeVisible();
}

/** Asks the AI, which says this, or is not there, or is still thinking. */
async function askAi(at: Tools, answer: object | number | null, isNext = false) {
  if (!isNext) await call(at, { ready: 2, ai: 'may' });
  await at.page.route('**/api/csrf', (route) => route.fulfill({ status: 204 }));
  await at.page.route('**/api/jessie', (route) =>
    answer === null
      ? undefined // it never comes
      : typeof answer === 'number'
        ? route.fulfill({ status: answer, json: { code: 'too_many', detail: '' } })
        : route.fulfill({ json: answer }),
  );
  await ask(at, 'xyz', null);
}

/** `has`: what is on the phone. null: her card is open already. */
async function ask(at: Tools, words: string, has: Phone | null = { ready: 2 }) {
  const { page } = answers[at.language];
  if (has) await call(at, has);
  const field = at.page.getByRole('textbox', { name: page.question });
  await field.fill(words);
  await expect(field).toHaveValue(words); // the card has just opened, and leaves them in the field
  await at.page.getByRole('button', { name: page.ask, exact: true }).click();
}
