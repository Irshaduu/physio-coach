import { expect, type Page } from '@playwright/test';
import { SETS } from '../web/src/library';
import { photo } from './helpers';
import {
  ACCOUNT,
  exercise,
  hour,
  id,
  type Language,
  ME,
  many,
  NAMES,
  paused,
  phase,
  phone,
  put,
  refused,
  run,
  type State,
  TEN,
  type Tools,
  texts,
} from './phone';
import { SESSION_STATES } from './session-states';

/**
 * Every state of every screen, each reached from an empty phone, in both languages. The first word
 * of a name is the screen.
 */
export const STATES: State[] = [
  {
    name: 'first',
    main: ['google', 'no_account', 'use_username', 'privacy'],
    open: (at) => phone(at, '/', { isNew: true }),
  },
  { name: 'home empty', main: ['welcome_choose', 'welcome_own'], open: (at) => phone(at, '/') },
  {
    name: 'home empty undo',
    main: ['undo', 'welcome_choose'],
    open: async (at) => {
      await phone(at, `/workouts/${id(1)}`, { mine: 1 });
      await at.page.getByRole('button', { name: at.text.delete_workout }).click();
      await expect(at.page.getByRole('button', { name: at.text.undo })).toBeVisible();
    },
  },
  {
    name: 'home',
    main: ['start', 'change', 'add_exercise'],
    open: (at) => phone(at, '/', { mine: 2, ready: 7, days: TEN }),
  },
  {
    name: 'home with one exercise',
    main: ['start', 'change', 'add_exercise'],
    open: (at) => phone(at, '/', { mine: 1 }),
  },
  {
    name: 'home undo',
    main: ['undo', 'start'],
    open: async (at) => {
      await phone(at, '/', { mine: 2, ready: 2 });
      await at.page.locator(`main a[href="/workouts/${id(2)}"]`).click();
      await at.page.getByRole('button', { name: at.text.delete_workout }).click();
      await expect(at.page.getByRole('button', { name: at.text.undo })).toBeVisible();
    },
  },
  {
    name: 'plan',
    main: ['close', 'add_exercise'],
    open: (at) => phone(at, '/plan', { mine: 2, ready: 7 }),
  },
  {
    name: 'plan undo',
    main: ['undo', 'close'],
    open: async (at) => {
      await phone(at, '/plan', { mine: 2, ready: 2 });
      await at.page.getByRole('button', { name: at.text.delete }).last().click();
      await expect(at.page.getByRole('button', { name: at.text.undo })).toBeVisible();
    },
  },
  {
    name: 'plan in a pause',
    main: ['continue', 'add_exercise'],
    open: async (at) => {
      await paused(at);
      await at.page.getByRole('link', { name: at.text.change, exact: true }).click();
      await expect(at.page.getByRole('heading', { name: at.text.my_plan })).toBeVisible();
    },
  },
  { name: 'exercises', main: ['close'], open: (at) => phone(at, '/exercises', { ready: 2 }) },
  {
    name: 'exercises of the knee',
    main: ['close'],
    open: (at) => phone(at, '/exercises?part=knee', { ready: ['quad-set', 'heel-slide'] }),
  },
  {
    name: 'exercises in a pause',
    main: ['continue'],
    open: async (at) => {
      await paused(at);
      await at.page.getByRole('link', { name: at.text.add_exercise }).click();
      await expect(at.page.getByRole('searchbox')).toBeVisible();
    },
  },
  {
    name: 'exercises, all of a set in the plan',
    main: ['close'],
    open: async (at) => {
      const [set] = SETS.filter(({ body_part }) => body_part === 'knee');
      await phone(at, '/exercises?part=knee', { ready: set?.workouts });
      await expect(at.page.getByRole('button', { name: at.text.set_added }).first()).toBeVisible();
    },
  },
  { name: 'exercises found', open: (at) => search(at, at.text.need.towel) },
  { name: 'exercises, nothing found', open: (at) => search(at, 'xyz') },
  {
    name: 'exercise',
    main: ['add_to_plan'],
    open: (at) => phone(at, `/exercises/${exercise('quad-set').id}`),
  },
  {
    name: 'exercise in the plan',
    main: ['in_plan', 'take_off'],
    open: (at) => phone(at, `/exercises/${exercise('quad-set').id}`, { ready: ['quad-set'] }),
  },
  {
    name: 'exercise undo',
    main: ['undo', 'add_to_plan'],
    open: async (at) => {
      await phone(at, `/exercises/${exercise('quad-set').id}`, { ready: ['quad-set'] });
      await at.page.getByRole('button', { name: at.text.take_off }).click();
      await expect(at.page.getByRole('button', { name: at.text.undo })).toBeVisible();
    },
  },
  { name: 'exercise that is gone', main: ['back'], open: (at) => phone(at, '/exercises/unknown') },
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
  { name: 'me', main: ['title_save'], open: (at) => phone(at, '/me') },
  {
    name: 'me delete',
    main: ['keep', 'yes_delete'],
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
    main: ['cancel', 'sign_out_anyway'],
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
  { name: 'save', main: ['google', 'title_save'], open: (at) => phone(at, '/save', { ready: 2 }) },
  { name: 'save nothing yet', main: ['google', 'title_account'], open: (at) => phone(at, '/save') },
  {
    name: 'save missing',
    main: ['title_save'],
    open: async (at) => {
      await phone(at, '/save', { ready: 2 });
      await at.page.locator('button[type=submit]').click();
    },
  },
  {
    name: 'save weak password',
    main: ['title_save'],
    open: async (at) => {
      await phone(at, '/save', { ready: 2 });
      await refused(at, 422, 'weak_password', 'password');
    },
  },
  {
    name: 'saved',
    main: ['to_home'],
    open: (at) => phone(at, '/save', { me: ACCOUNT, ready: 2 }),
  },
  { name: 'sign in', main: ['google', 'title_sign_in'], open: (at) => phone(at, '/sign-in') },
  {
    name: 'sign in wrong',
    main: ['title_sign_in'],
    open: async (at) => {
      await phone(at, '/sign-in');
      await refused(at, 401, 'wrong_sign_in');
    },
  },
  {
    name: 'google failed',
    main: ['google', 'to_home'],
    open: (at) => phone(at, '/google?problem=google_refused'),
  },
  { name: 'privacy', main: ['back'], open: (at) => phone(at, '/privacy') },
  {
    name: 'demo in use',
    main: ['to_home'],
    open: async (at) => {
      await phone(at, '/demo', { mine: 1, me: ACCOUNT });
      await expect(at.page.getByText(at.text.demo_not_empty)).toBeVisible();
    },
  },
  {
    name: 'demo failed',
    main: ['try_again'],
    open: async (at) => {
      await phone(at, '/demo');
      await expect(at.page.getByRole('button', { name: at.text.try_again })).toBeVisible();
    },
  },
];

async function search(at: Tools, words: string) {
  await phone(at, '/exercises');
  await at.page.getByRole('searchbox').fill(words);
  await expect(at.page.getByRole('status').first()).toBeVisible();
}

export async function openState(page: Page, language: Language, state: State): Promise<void> {
  const text = texts[language];
  await page.clock.install({ time: hour(10) });
  await state.open({ page, language, text });
  for (const word of state.main ?? []) {
    const control = page.getByRole('button', { name: text[word] });
    await expect(control.or(page.getByRole('link', { name: text[word] })).first()).toBeVisible();
  }
}
