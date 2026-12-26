import { expect, type Page } from '@playwright/test';
import library from '../shared/library.json';
import { photo } from './helpers';
import {
  ACCOUNT,
  coach,
  hour,
  id,
  type Language,
  ME,
  many,
  NAMES,
  phase,
  phone,
  put,
  refused,
  run,
  TEN,
  type Tools,
  texts,
} from './phone';

/** Every state of every screen, each reached from an empty phone, in both languages. */
type State = { name: string; open: (tools: Tools) => Promise<void> };

export const STATES: State[] = [
  { name: 'first time', open: (at) => phone(at, '/') },
  { name: 'workouts 1', open: (at) => phone(at, '/', { mine: 1 }) },
  { name: 'workouts 9', open: (at) => phone(at, '/', { mine: 2, ready: 7 }) },
  {
    name: 'workouts order',
    open: async (at) => {
      await phone(at, '/', { mine: 2, ready: 2 });
      await at.page.getByRole('button', { name: at.text.change_order }).click();
    },
  },
  {
    name: 'workouts undo',
    open: async (at) => {
      await phone(at, '/', { mine: 2, ready: 2 });
      await at.page.locator(`a[href="/workouts/${id(2)}"]`).click();
      await at.page.getByRole('button', { name: at.text.delete_workout }).click();
      await expect(at.page.getByRole('button', { name: at.text.undo })).toBeVisible();
    },
  },
  {
    name: 'workouts continue',
    open: async (at) => {
      await coach(at, phase(at.page, at.text.relax, 4));
      await at.page.goto('/');
      await expect(at.page.getByRole('button', { name: at.text.start_again })).toBeVisible();
    },
  },
  { name: 'new empty', open: (at) => phone(at, '/new') },
  {
    name: 'new error',
    open: async (at) => {
      await phone(at, '/new');
      await at.page.locator('button[type=submit]').click();
      await expect(at.page.getByRole('alert')).toBeVisible();
    },
  },
  {
    name: 'new photo',
    open: async (at) => {
      await phone(at, '/new');
      const file = { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: await photo(at.page) };
      await at.page.getByLabel(at.text.choose_photo).setInputFiles(file);
      await expect(at.page.getByRole('img')).toBeVisible();
    },
  },
  {
    name: 'new photo failed',
    open: async (at) => {
      await phone(at, '/new');
      const file = { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no') };
      await at.page.getByLabel(at.text.choose_photo).setInputFiles(file);
      await expect(at.page.getByText(at.text.photo_failed)).toBeVisible();
    },
  },
  {
    name: 'new numbers',
    open: async (at) => {
      await phone(at, '/new');
      await at.page.getByRole('button', { name: at.text.change_numbers }).click();
    },
  },
  { name: 'change own', open: (at) => phone(at, `/workouts/${id(2)}`, { mine: 2 }) },
  {
    name: 'change ready',
    open: (at) => phone(at, `/workouts/${library.workouts[7]?.id}`, { ready: 9 }),
  },
  { name: 'ready', open: (at) => phone(at, '/ready') },
  {
    name: 'ready added',
    open: async (at) => {
      await phone(at, '/ready');
      await at.page.locator('li button').first().click();
      await expect(at.page.locator('li button').first()).toHaveAttribute('aria-disabled', 'true');
    },
  },
  { name: 'ready none', open: (at) => phone(at, '/ready', { ready: 9 }) },
  { name: 'coach intro', open: (at) => coach(at, phase(at.page, at.text.about_safety)) },
  { name: 'coach hold', open: (at) => coach(at, phase(at.page, at.text.hold, 7)) },
  { name: 'coach relax', open: (at) => coach(at, phase(at.page, at.text.relax, 4)) },
  { name: 'coach break', open: (at) => coach(at, phase(at.page, at.text.rest, 58)) },
  {
    name: 'coach paused',
    open: async (at) => {
      await coach(at, phase(at.page, at.text.hold, 7));
      await at.page.getByRole('button', { name: at.text.pause }).click();
    },
  },
  {
    name: 'coach away',
    open: async (at) => {
      await coach(at, phase(at.page, at.text.hold, 7));
      await at.page.clock.fastForward(120_000);
      await run(at.page, phase(at.page, at.text.paused_away));
    },
  },
  {
    name: 'coach after skip',
    open: async (at) => {
      await coach(at, phase(at.page, at.text.hold, 7), { mine: 2, ready: 1 });
      await at.page.getByRole('button', { name: at.text.skip }).click();
      await expect(at.page.getByRole('button', { name: at.text.go_back })).toBeVisible();
    },
  },
  {
    name: 'coach stop, nothing done',
    open: async (at) => {
      await coach(at, phase(at.page, at.text.hold, 7));
      await at.page.getByRole('button', { name: at.text.stop, exact: true }).click();
    },
  },
  {
    name: 'coach stop, something done',
    open: async (at) => {
      await coach(at, phase(at.page, at.text.relax, 4));
      await at.page.getByRole('button', { name: at.text.stop, exact: true }).click();
    },
  },
  {
    name: 'coach after a reload',
    open: async (at) => {
      await coach(at, phase(at.page, at.text.relax, 4));
      await at.page.reload();
      await run(at.page, phase(at.page, at.text.to_workouts));
    },
  },
  {
    name: 'coach without a session',
    open: async (at) => {
      await phone(at, '/go');
      await run(at.page, phase(at.page, at.text.no_run));
    },
  },
  ...[
    [20, 20],
    [0, 20],
  ].map(([done, target]) => ({
    name: `finished ${done}`,
    open: async (at: Tools) => {
      await phone(at, '/done', { mine: 1, days: [0] });
      await at.page.evaluate((usr) => history.replaceState({ usr, key: 'finish', idx: 0 }, ''), {
        done,
        target,
      });
      await at.page.reload();
      await expect(at.page.getByRole('heading', { level: 1 })).toBeVisible();
    },
  })),
  { name: 'progress 0', open: (at) => phone(at, '/progress') },
  { name: 'progress 1', open: (at) => phone(at, '/progress', { days: [0] }) },
  { name: 'progress 10', open: (at) => phone(at, '/progress', { days: TEN }) },
  { name: 'progress 400', open: (at) => phone(at, '/progress', { days: many(400) }) },
  {
    name: 'progress at night',
    open: async (at) => {
      await at.page.clock.install({ time: hour(2) });
      await phone(at, '/progress', { days: [0], me: { daily_goal: 3 } });
      await expect(at.page.getByText(at.text.at_night)).toBeVisible();
    },
  },
  {
    name: 'me guest',
    open: async (at) => {
      await phone(at, '/me');
      await at.page.locator('summary').click();
    },
  },
  {
    name: 'me delete',
    open: async (at) => {
      await phone(at, '/me');
      await at.page.getByRole('button', { name: at.text.delete_everything }).click();
    },
  },
  { name: 'me account', open: (at) => phone(at, '/me', { me: ACCOUNT }) },
  {
    name: 'me waiting, refused',
    open: async (at) => {
      await phone(at, '/me', { me: ACCOUNT });
      const body = { language: at.language };
      const name = NAMES[at.language][1];
      await put(at.page, {
        outbox: [{ address: 'me', sending: 0, tries: 0, change: { kind: 'me', body } }],
        problems: [
          { change: { kind: 'photo', id: id(1) }, name, code: 'invalid' },
          { change: { kind: 'list', body: [] }, name: '', code: 'invalid' },
        ],
      });
      await at.page.reload();
      await run(at.page, phase(at.page, at.text.waiting(1)));
    },
  },
  {
    name: 'me sign out anyway',
    open: async (at) => {
      await phone(at, '/me', { me: ACCOUNT });
      await put(at.page, {
        problems: [{ change: { kind: 'list', body: [] }, name: '', code: 'invalid' }],
      });
      const me = { ...ME, ...ACCOUNT, language: at.language };
      await at.page.route('**/api/**', (route) =>
        route.fulfill({ json: { me, workouts: [], list: [], sessions: [] } }),
      );
      await at.page.getByRole('button', { name: at.text.sign_out, exact: true }).click();
      await expect(at.page.getByRole('dialog')).toBeVisible();
    },
  },
  { name: 'save', open: (at) => phone(at, '/save') },
  {
    name: 'save missing',
    open: async (at) => {
      await phone(at, '/save');
      await at.page.locator('button[type=submit]').click();
    },
  },
  {
    name: 'save weak password',
    open: async (at) => {
      await phone(at, '/save');
      await refused(at, 422, 'weak_password', 'password');
    },
  },
  { name: 'saved', open: (at) => phone(at, '/save', { me: ACCOUNT }) },
  { name: 'sign in', open: (at) => phone(at, '/sign-in') },
  {
    name: 'sign in wrong',
    open: async (at) => {
      await phone(at, '/sign-in');
      await refused(at, 401, 'wrong_sign_in');
    },
  },
  {
    name: 'demo in use',
    open: async (at) => {
      await phone(at, '/demo', { mine: 1, me: ACCOUNT });
      await expect(at.page.getByText(at.text.demo_not_empty)).toBeVisible();
    },
  },
  {
    name: 'demo failed',
    open: async (at) => {
      await phone(at, '/demo');
      await expect(at.page.getByRole('button', { name: at.text.try_again })).toBeVisible();
    },
  },
];

export async function openState(page: Page, language: Language, state: State): Promise<void> {
  await page.clock.install({ time: hour(10) });
  await state.open({ page, language, text: texts[language] });
}
