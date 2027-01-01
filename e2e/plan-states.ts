import { expect } from '@playwright/test';
import { SETS } from '../web/src/library';
import { LANGUAGES } from '../web/src/text/languages';
import { nameOf } from '../web/src/text/texts';
import { ALL, canInstall, exercise, id, paused, phone, type State, TEN, type Tools } from './phone';

/** Every state on the way to a session: the first page, Home, My plan and the exercises. */
export const PLAN_STATES: State[] = [
  {
    name: 'first',
    main: ['with_google', 'no_account', 'title_sign_in', 'privacy'],
    open: (at) => phone(at, '/', { isNew: true }),
  },
  { name: 'home empty', main: ['welcome_choose', 'welcome_own'], open: (at) => phone(at, '/') },
  {
    name: 'home empty undo',
    main: ['welcome_choose', 'undo'], // the message is on the page before for a moment, too
    open: async (at) => {
      await phone(at, `/workouts/${id(1)}`, { mine: 1 });
      await at.page.getByRole('button', { name: at.text.delete_workout }).click();
      await yes(at);
    },
  },
  {
    name: 'home',
    main: ['start', 'my_plan'],
    open: (at) => phone(at, '/', { mine: 2, ready: 7, days: TEN }),
  },
  {
    name: 'home, the app can be installed',
    main: ['start', 'my_plan', 'install'],
    open: async (at) => {
      await phone(at, '/', { mine: 2, ready: 3 });
      await canInstall(at);
    },
  },
  {
    name: 'home with one exercise',
    main: ['start', 'my_plan'],
    open: (at) => phone(at, '/', { mine: 1 }),
  },
  {
    name: 'home undo',
    main: ['start', 'undo'],
    open: async (at) => {
      await phone(at, '/', { mine: 2, ready: 2 });
      await at.page.locator(`main a[href="/workouts/${id(2)}"]`).click();
      await at.page.getByRole('button', { name: at.text.delete_workout }).click();
      await yes(at);
    },
  },
  {
    name: 'home, another language does not come',
    open: async (at) => {
      await phone(at, '/', { mine: 2 });
      await at.page.route('**/assets/*.js', (route) => route.abort());
      const now = `${at.text.language}: ${LANGUAGES[at.language].name}`;
      await at.page.locator('main').getByRole('button', { name: now }).click();
      const other = ALL.filter((each) => each !== 'en' && each !== at.language)[0] ?? 'en';
      await at.page.getByRole('button', { name: LANGUAGES[other].name, exact: true }).click();
      await expect(at.page.getByRole('alert')).toBeVisible();
    },
  },
  {
    name: 'plan',
    main: ['close', 'add_exercise'],
    open: (at) => phone(at, '/plan', { mine: 2, ready: 7 }),
  },
  {
    name: 'plan, delete?',
    main: ['keep', 'yes_delete'],
    open: async (at) => {
      await phone(at, '/plan', { mine: 2, ready: 2 });
      await at.page
        .getByRole('button', { name: `${at.text.delete}: ` })
        .last()
        .click();
      await expect(at.page.getByRole('dialog')).toBeVisible();
    },
  },
  {
    name: 'plan undo',
    main: ['close', 'undo'],
    open: async (at) => {
      await phone(at, '/plan', { mine: 2, ready: 2 });
      await at.page
        .getByRole('button', { name: `${at.text.delete}: ` })
        .last()
        .click();
      await yes(at);
    },
  },
  {
    name: 'plan, nothing is left of the session',
    main: ['done', 'add_exercise'],
    open: async (at) => {
      await takenOut(at);
    },
  },
  {
    name: 'pause, nothing is left',
    main: ['done', 'my_plan'],
    open: async (at) => {
      await takenOut(at);
      await at.page.getByRole('button', { name: at.text.back, exact: true }).click();
      await expect(at.page.getByRole('heading', { name: at.text.nothing_left })).toBeVisible();
      await at.page.clock.runFor(7000); // the message goes
    },
  },
  {
    name: 'plan in a pause',
    main: ['continue', 'add_exercise'],
    open: async (at) => {
      await paused(at);
      await at.page.getByRole('link', { name: at.text.my_plan, exact: true }).click();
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
      await at.page.getByRole('link', { name: at.text.tab_exercises, exact: true }).click();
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
  {
    name: 'exercises found, with sets',
    open: (at) => search(at, nameOf({ id: 'knee', name: '' }, at.language)),
  },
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
    main: ['add_to_plan', 'undo'],
    open: async (at) => {
      await phone(at, `/exercises/${exercise('quad-set').id}`, { ready: ['quad-set'] });
      await at.page.getByRole('button', { name: at.text.take_off }).click();
      await expect(at.page.getByRole('button', { name: at.text.undo })).toBeVisible();
    },
  },
  { name: 'exercise that is gone', main: ['back'], open: (at) => phone(at, '/exercises/unknown') },
];

/** Answers the question, which takes no answer in its first second. */
async function yes({ page, text }: Tools) {
  await page.clock.runFor(1000);
  await page.getByRole('button', { name: text.yes_delete }).click();
  await expect(page.getByRole('button', { name: text.undo })).toBeVisible();
}

/** My plan in a pause of the last exercise, which is taken out. */
async function takenOut(at: Tools) {
  const { page, text } = at;
  await paused(at, { ready: 3 });
  for (const _ of [1, 2]) {
    await page.clock.runFor(1000);
    await page.getByRole('button', { name: text.skip, exact: true }).click();
    await expect(page.getByRole('button', { name: text.pause, exact: true })).toBeVisible();
    await page.clock.runFor(1000);
    await page.getByRole('button', { name: text.pause, exact: true }).click();
    await expect(page.getByRole('heading', { name: text.paused })).toBeVisible();
  }
  await page.getByRole('link', { name: text.my_plan, exact: true }).click();
  await page
    .getByRole('button', { name: `${text.take_out}: ` })
    .last()
    .click();
  await expect(page.getByRole('button', { name: new RegExp(`^${text.done}`) })).toBeVisible();
}

async function search(at: Tools, words: string) {
  await phone(at, '/exercises');
  await at.page.getByRole('searchbox').fill(words);
  await expect(at.page.getByRole('status').first()).toBeVisible();
}
