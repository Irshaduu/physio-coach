import { devices, expect, type Locator, type Page } from '@playwright/test';
import { settled, whatIsWrong } from './checks';
import { standsOut, test } from './helpers';
import { ALL, type Language, NAMES, texts, wordOf } from './phone';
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
  ['tab_home', '/'],
] as const;
/** One of each kind of layout. access.spec.ts looks at all of them at 1366 x 768. */
const SCREENS = [
  'first',
  'home empty',
  'home',
  'pause',
  'plan',
  'exercises of the knee',
  'exercise',
  'ask',
  'jessie',
  'jessie, pain in a part of the body',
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

    for (const language of ALL) {
      test(`nothing overlaps or sticks out, and the main button is in sight: ${language}`, async ({
        browser,
        baseURL,
      }) => {
        test.setTimeout(90_000);
        const text = texts[language];
        const problems: string[] = [];
        for (const name of SCREENS) {
          const context = await browser.newContext({ baseURL });
          const page = await context.newPage();
          const { main = [] } = await open(page, name, language);
          await settled(page);
          const words = { short: NAMES[language], main: main.map((word) => wordOf(text, word)) };
          const wrong = await page.evaluate(whatIsWrong, words);
          problems.push(...wrong.map((each) => `${name}: ${each}`));
          await context.close();
        }
        expect(problems).toEqual([]);
      });
    }

    test('the bar at the side leads to all places, with a few keys', async ({
      page,
      browserName,
    }) => {
      await open(page, 'home');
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
        // From the screen the way back goes by "Back", if it has that, and by Jessie.
        for (let step = 0; step <= PLACES.length + 1 && !(await isHere()); step++) {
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

    test('in the bar stand the four places and, at its foot, Jessie: one of them stands out', async ({
      page,
    }) => {
      await open(page, 'progress');
      const bar = page.getByRole('navigation');
      const [places, jessie] = [bar.getByRole('link'), bar.getByRole('button')];
      await expect(places).toHaveText(['Home', 'Exercises', 'Progress', 'Me']);
      await expect(jessie).toHaveText(['Jessie here']);
      const [last, she] = [await boxOf(places.last()), await boxOf(jessie)];
      expect(she.y - (last.y + last.height)).toBeGreaterThan(60); // she is no fifth place
      expect(height - (she.y + she.height)).toBeLessThan(40);
      expect(await standsOut(page)).toEqual(['Progress']);
      await jessie.click();
      expect(await standsOut(page)).toEqual(['Jessie here']);
      await page.keyboard.press('Escape');
      expect(await standsOut(page)).toEqual(['Progress']);
    });

    test('the language is in Me, and there it is in sight', async ({ page }) => {
      await open(page, 'me');
      await page.getByRole('button', { name: 'Language: English' }).click();
      await page.getByRole('button', { name: 'മലയാളം' }).click();
      await expect(page.locator('html')).toHaveAttribute('lang', 'ml');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(texts.ml.title_me);
      await expect(page.getByRole('button', { name: 'ഭാഷ: മലയാളം' })).toBeInViewport({ ratio: 1 });
    });
  });
}

test('Jessie answers with the keyboard alone, beside the bar, and then the focus is back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, 'home');
  const [jessie, card] = [
    page.getByRole('button', { name: 'Jessie here' }),
    page.getByRole('dialog', { name: 'Jessie here' }),
  ];
  await jessie.focus();
  await page.keyboard.press('Enter');
  const field = card.getByRole('textbox');
  await expect(field).toBeFocused();
  const [bar, here] = [await boxOf(page.locator('nav')), await boxOf(card)];
  expect(here.x).toBeGreaterThan(bar.width);
  await page.keyboard.type('no sound');
  await page.keyboard.press('Enter');
  await expect(card.getByRole('heading')).toHaveText('I hear nothing');
  await expect(field).toBeFocused(); // the next question can follow at once
  await expect(field).toHaveValue('');
  await page.keyboard.type(' ');
  await expect(page).toHaveURL('/'); // the space bar starts no session behind the card
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await expect(jessie).toBeFocused();
});

test('after a click with the mouse the space bar still pauses and goes on', async ({ page }) => {
  await open(page, 'home');
  const isPaused = page.getByRole('heading', { name: 'Paused' });
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page).toHaveURL('/go');
  for (const paused of [true, false, true]) {
    await page.clock.runFor(1000); // two presses at once are one
    await page.keyboard.press('Space');
    await expect(page).toHaveURL(paused ? '/' : '/go');
    await expect(isPaused).toHaveCount(paused ? 1 : 0);
  }
});

test('a whole session with the keyboard: start, pause with the space bar, stop', async ({
  page,
}) => {
  await open(page, 'home');
  await page.getByRole('button', { name: 'Start', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/go');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await page.clock.runFor(1000); // two presses at once are one
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible(); // the pause has a Stop, too
  await page.getByRole('button', { name: 'Stop', exact: true }).focus();
  await page.keyboard.press('Enter');
  const question = page.getByRole('dialog');
  await expect(question.getByRole('button', { name: 'Continue' })).toBeFocused(); // the safe answer
  await question.getByRole('button', { name: 'Stop', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible(); // nothing was done
});
