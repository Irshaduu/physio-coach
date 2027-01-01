import { expect } from '@playwright/test';
import {
  ACCOUNT,
  answers,
  canInstall,
  id,
  ME,
  NAMES,
  phase,
  phone,
  put,
  refused,
  run,
  type State,
  type Tools,
} from './phone';

/** Every state of Me, of the accounts, and of what comes back from Google. */
export const ACCOUNT_STATES: State[] = [
  { name: 'me', main: ['title_account'], open: (at) => phone(at, '/me') },
  {
    name: 'me, the app can be installed',
    main: ['install'],
    open: async (at) => {
      await phone(at, '/me');
      await canInstall(at);
    },
  },
  { name: 'me on an iPhone', main: ['install_iphone', 'title_account'], open: meOnIphone },
  {
    name: 'me, how an iPhone takes the app',
    main: ['shut'],
    open: async (at) => {
      await meOnIphone(at);
      await at.page.getByRole('button', { name: at.text.install_iphone }).click();
      await expect(at.page.getByText(answers[at.language].apple.done)).toBeVisible();
    },
  },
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
  { name: 'save', main: ['with_google', 'title_account'], open: (at) => phone(at, '/save') },
  {
    name: 'save missing',
    main: ['title_account'],
    open: async (at) => {
      await phone(at, '/save', { ready: 2 });
      await at.page.locator('button[type=submit]').click();
    },
  },
  {
    name: 'save weak password',
    main: ['title_account'],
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
  { name: 'sign in', main: ['with_google', 'title_sign_in'], open: (at) => phone(at, '/sign-in') },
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
    main: ['with_google', 'to_home'],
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

async function meOnIphone(at: Tools): Promise<void> {
  await at.page.addInitScript((userAgent) => {
    Object.defineProperty(navigator, 'userAgent', { get: () => userAgent });
  }, 'iPhone OS 18_6 Version/26.0 Safari');
  await phone(at, '/me');
}
