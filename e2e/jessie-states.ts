import { expect } from '@playwright/test';
import { answers, exercise, type Phone, phone, type State, type Tools } from './phone';

/** Jessie's card, with each kind of answer, and the page with all questions. */
export const JESSIE_STATES: State[] = [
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

async function ask(at: Tools, words: string) {
  const { page } = answers[at.language];
  await call(at);
  const field = at.page.getByRole('textbox', { name: page.question });
  await field.fill(words);
  await expect(field).toHaveValue(words); // the card has just opened, and leaves them in the field
  await at.page.getByRole('button', { name: page.ask, exact: true }).click();
}
