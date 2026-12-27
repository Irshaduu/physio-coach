import { devices, expect, type Locator, type Page } from '@playwright/test';
import { settled, whatIsWrong } from './checks';
import { test } from './helpers';
import { type Language, NAMES, texts } from './phone';
import { openState, STATES } from './states';

test.use({
  userAgent: async ({ browserName }, use) => {
    await use(devices[browserName === 'webkit' ? 'Desktop Safari' : 'Desktop Chrome'].userAgent);
  },
  isMobile: false,
  hasTouch: false,
  deviceScaleFactor: 1,
  timezoneId: 'UTC',
  serviceWorkers: 'block',
});

const PLACES = [
  ['tab_exercises', '/exercises'],
  ['tab_progress', '/progress'],
  ['tab_me', '/me'],
  ['tab_today', '/'],
] as const;
/** One of each kind of layout. access.spec.ts looks at all of them at 1366 x 768. */
const SCREENS = [
  'welcome',
  'today',
  'exercises of the knee',
  'exercise',
  'own, new',
  'session rest',
  'finished 20',
  'progress',
  'me',
  'save',
];

async function open(page: Page, name: string, language: Language = 'en') {
  const state = STATES.find((each) => each.name === name);
  if (!state) throw new Error(`No state "${name}"`);
  await openState(page, language, state);
  return state;
}

async function boxOf(what: Locator) {
  const box = await what.boundingBox();
  if (!box) throw new Error('Not on the screen');
  return box;
}

for (const [width, height, bar] of [
  [1280, 720, 'narrow'],
  [1440, 900, 'wide'],
] as const) {
  test.describe(`${width} x ${height}, with the ${bar} bar`, () => {
    test.use({ viewport: { width, height } });

    test('nothing overlaps or sticks out, and the main button is in sight', async ({
      browser,
      baseURL,
    }) => {
      test.setTimeout(90_000);
      const problems: string[] = [];
      for (const language of ['en', 'ml'] satisfies Language[]) {
        const text = texts[language];
        for (const name of SCREENS) {
          const context = await browser.newContext({ baseURL });
          const page = await context.newPage();
          const { main = [] } = await open(page, name, language);
          await settled(page);
          const words = { short: NAMES[language], main: main.map((word) => text[word]) };
          const wrong = await page.evaluate(whatIsWrong, words);
          problems.push(...wrong.map((each) => `${language} ${name}: ${each}`));
          await context.close();
        }
      }
      expect(problems).toEqual([]);
    });

    test('the bar at the side leads to all four places, with a few keys', async ({
      page,
      browserName,
    }) => {
      await open(page, 'today');
      const text = texts.en;
      const bar = page.getByRole('navigation');
      const beside = await boxOf(bar);
      expect(beside).toMatchObject({ x: 0, y: 0, height });
      const comesFirst = await bar.evaluate((nav) => {
        const screen = document.querySelector('main') as Element;
        return !!(nav.compareDocumentPosition(screen) & Node.DOCUMENT_POSITION_FOLLOWING);
      });
      expect(comesFirst).toBe(true); // or there would be a hundred exercises before it
      const title = page.getByRole('heading', { level: 1 });
      for (const [word, address] of PLACES) {
        const place = bar.getByRole('link', { name: text[word], exact: true });
        const isHere = () => place.evaluate((link) => link === document.activeElement);
        // Safari goes to links with Tab only if somebody has switched that on.
        if (browserName === 'webkit') await place.focus();
        // From the screen the way back goes by the language, which is below the four places.
        for (let step = 0; step <= PLACES.length && !(await isHere()); step++) {
          await page.keyboard.press('Shift+Tab');
        }
        await expect(place).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(address);
        await expect(place).toHaveAttribute('aria-current', 'page');
        await expect(title).toBeFocused();
        expect((await boxOf(title)).x).toBeGreaterThan(beside.width);
      }
      await page.goto('/new');
      await expect(bar).toBeVisible(); // on a phone only on the main screens
    });

    test('the bar at the side changes the language on every screen, with one click', async ({
      page,
    }) => {
      await open(page, 'progress');
      const bar = page.getByRole('navigation');
      await bar.getByRole('button', { name: 'മലയാളം' }).click();
      await expect(page.locator('html')).toHaveAttribute('lang', 'ml');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(texts.ml.title_progress);
      await page.clock.runFor(1000); // two clicks at once are one
      await bar.getByRole('button', { name: 'English' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(texts.en.title_progress);
    });
  });
}

test('settings with the mouse: afterwards the space bar pauses, and does not open them again', async ({
  page,
}) => {
  await open(page, 'session hold', 'ml');
  const { ml } = texts;
  const sheet = page.getByRole('dialog', { name: ml.settings });
  await page.getByRole('button', { name: ml.settings }).click();
  // Where the focus is, there the arrow keys begin: with the language that is chosen.
  await expect(sheet.getByRole('radio', { name: 'മലയാളം' })).toBeFocused();
  await sheet.getByRole('button', { name: ml.continue }).click();
  await expect(sheet).toHaveCount(0);
  await page.clock.runFor(1000);
  await page.keyboard.press('Space');
  await expect(page.getByText(ml.paused, { exact: true }).first()).toBeVisible();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ml');
});

test('a whole session with the keyboard: start, pause with the space bar, stop', async ({
  page,
}) => {
  await open(page, 'today');
  await page.getByRole('button', { name: 'Start', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/go');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByText('Paused', { exact: true })).toBeVisible();
  await page.clock.runFor(1000); // two presses at once are one
  await page.keyboard.press('Space');
  await expect(page.getByText('Paused', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Stop', exact: true }).focus();
  await page.keyboard.press('Enter');
  const question = page.getByRole('dialog');
  await expect(question.getByRole('button', { name: 'Continue' })).toBeFocused(); // the safe answer
  await question.getByRole('button', { name: 'Stop', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Stopped' })).toBeVisible();
});
