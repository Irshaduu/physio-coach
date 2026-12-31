import { expect, type Page } from '@playwright/test';
import { ACCOUNT_STATES } from './account-states';
import { holdClock } from './checks';
import { photo } from './helpers';
import { hour, id, type Language, many, phone, type State, TEN, texts, wordOf } from './phone';
import { PLAN_STATES } from './plan-states';
import { SESSION_STATES } from './session-states';

/**
 * Every state of every screen, each reached from an empty phone, in every language. The first word
 * of a name is the screen.
 */
export const STATES: State[] = [
  ...PLAN_STATES,
  { name: 'own, new', main: ['create'], open: (at) => phone(at, '/new') },
  {
    name: 'own without a name',
    main: ['create'],
    open: async (at) => {
      await phone(at, '/new');
      await at.page.locator('button[type=submit]').click();
      await expect(at.page.getByRole('alert')).toBeVisible();
    },
  },
  {
    name: 'own photo',
    main: ['create'],
    open: async (at) => {
      await phone(at, '/new');
      const file = { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: await photo(at.page) };
      await at.page.getByLabel(at.text.choose_photo).setInputFiles(file);
      await expect(at.page.getByRole('img')).toBeVisible();
    },
  },
  {
    name: 'own photo failed',
    main: ['create'],
    open: async (at) => {
      await phone(at, '/new');
      const file = { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no') };
      await at.page.getByLabel(at.text.choose_photo).setInputFiles(file);
      await expect(at.page.getByText(at.text.photo_failed)).toBeVisible();
    },
  },
  {
    name: 'own, change',
    main: ['save'],
    open: (at) => phone(at, `/workouts/${id(2)}`, { mine: 2 }),
  },
  {
    name: 'own that is gone',
    main: ['to_home'],
    open: (at) => phone(at, `/workouts/${id(2)}`, { mine: 1 }),
  },
  ...SESSION_STATES,
  { name: 'progress', open: (at) => phone(at, '/progress', { days: TEN }) },
  { name: 'progress 0', open: (at) => phone(at, '/progress') },
  { name: 'progress 1', open: (at) => phone(at, '/progress', { days: [0] }) },
  { name: 'progress 400', open: (at) => phone(at, '/progress', { days: many(400) }) },
  {
    name: 'progress, the month before',
    open: async (at) => {
      await phone(at, '/progress', { days: many(40) });
      await at.page.getByRole('button', { name: at.text.month_before }).click();
    },
  },
  {
    name: 'progress at night',
    open: async (at) => {
      await at.page.clock.install({ time: hour(2) });
      await phone(at, '/progress', { days: [0], me: { daily_goal: 3 } });
      await expect(at.page.getByText(at.text.at_night)).toBeVisible();
    },
  },
  ...ACCOUNT_STATES,
];

export async function openState(page: Page, language: Language, state: State): Promise<void> {
  const text = texts[language];
  await page.clock.install({ time: hour(10) });
  await state.open({ page, language, text });
  for (const word of state.main ?? []) {
    const name = wordOf(text, word);
    const control = page.getByRole('button', { name });
    await expect(control.or(page.getByRole('link', { name })).first()).toBeVisible();
  }
  // The message with Undo stays for six seconds: a slow computer needs longer to look at it.
  if (state.main?.includes('undo')) await holdClock(page);
}
