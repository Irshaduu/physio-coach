import { expect } from '@playwright/test';
import { answers, exercise, phone, type State, type Tools } from './phone';

/** Asking the coach: the questions, and each kind of answer. */
export const ASK_STATES: State[] = [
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
      const { question, answer } = answers[at.language].app.password; // the longest one about the app
      await phone(at, '/ask');
      await at.page.getByText(question).click();
      await expect(at.page.getByText(answer.slice(0, 12))).toBeVisible();
    },
  },
  {
    name: 'ask, pain in a part of the body',
    open: async (at) => {
      const { question } = answers[at.language].body.pain;
      const part = at.page.locator('main a[href="/exercises?part=knee"]');
      await ask(at, `${question} ${{ en: 'Knee', ml: 'മുട്ട്', id: 'Lutut' }[at.language]}`);
      await expect(part).toBeVisible();
    },
  },
  {
    name: 'ask, danger',
    open: async (at) => {
      const { urgent } = answers[at.language].body;
      await ask(at, urgent.question);
      await expect(at.page.locator('details[open]')).toHaveCount(1);
    },
  },
  {
    name: 'ask, many exercises',
    open: async (at) => {
      await ask(at, at.text.need.towel);
      await at.page.getByRole('button', { name: /\d+/ }).click();
      const last = at.page.locator(`a[href="/exercises/${exercise('towel-twist').id}"]`);
      await expect(last).toBeVisible();
    },
  },
  {
    name: 'ask, nothing found',
    main: ['welcome_own'],
    open: async (at) => {
      await ask(at, 'xyz');
      await expect(at.page.getByRole('status')).toHaveText(answers[at.language].page.none);
    },
  },
  {
    name: 'ask, the answers do not come',
    main: ['try_again'],
    open: async (at) => {
      await at.page.route('**/assets/ask-*.js', (route) => route.abort());
      await phone(at, '/ask');
      await expect(at.page.getByRole('alert')).toBeVisible();
    },
  },
];

async function ask(at: Tools, words: string) {
  await phone(at, '/ask', { ready: 2 });
  await at.page.getByRole('searchbox').fill(words);
}
