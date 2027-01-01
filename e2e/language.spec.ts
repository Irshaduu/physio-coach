import { expect, type Page } from '@playwright/test';
import { LANGUAGES } from '../web/src/text/languages';
import { expectFirstPage, test } from './helpers';
import { ALL, answers, type Language, texts } from './phone';

/** The words of each language are a file of their own, except those in English. */
const OTHERS = ALL.filter((language) => language !== 'en');
const nameOn = (page: Page, language: Language) =>
  page.getByRole('button', { name: LANGUAGES[language].name, exact: true });
const expectIn = (page: Page, language: Language) =>
  expect(page.getByRole('heading', { level: 1 })).toHaveText(texts[language].welcome_title);

for (const language of ALL) {
  test(`a new phone in this language opens in it, and shows no other for a moment: ${language}`, async ({
    browser,
    baseURL,
  }) => {
    const { locale } = LANGUAGES[language];
    const context = await browser.newContext({ baseURL, locale });
    const page = await context.newPage();
    await page.addInitScript(() => {
      const seen = new Set<string>();
      Object.assign(window, { seen });
      new MutationObserver(() => {
        for (const { textContent } of document.querySelectorAll('h1')) seen.add(textContent);
      }).observe(document, { childList: true, subtree: true, characterData: true });
    });
    await page.goto('/');
    await expectIn(page, language);
    const seen = await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]);
    expect(seen).toEqual([texts[language].welcome_title]);
    await context.close();
  });
}

test('on the very first visit all languages are on the phone soon, and work without internet', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Playwright cannot switch the internet off for a WebKit service worker',
  );
  await page.goto('/');
  await expectFirstPage(page);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  for (const language of [...OTHERS, 'en'] as const) {
    await nameOn(page, language).click();
    await expectIn(page, language);
    await page.reload();
    await expectIn(page, language);
  }
});

test('the coach answers without internet, also when nobody has asked before', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Playwright cannot switch the internet off for a WebKit service worker',
  );
  await page.goto('/');
  await expectFirstPage(page);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await nameOn(page, 'ml').click();
  await expectIn(page, 'ml');
  await page.goto('/exercises');
  await page.getByRole('button', { name: texts.ml.jessie_here }).click();
  const field = page.getByRole('textbox', { name: answers.ml.page.question });
  await field.fill('muttu vedana');
  await field.press('Enter');
  const card = page.getByRole('dialog');
  await expect(card.getByRole('heading')).toHaveText(answers.ml.body.pain.question);
  await expect(card.locator('a[href="/exercises?part=knee"]')).toBeVisible();
  await expect(card.locator('img[src*="/jessie/"]').first()).toBeVisible(); // only when it has come
});

test.describe('on a bad line', () => {
  test.use({ serviceWorkers: 'block' });

  for (const language of OTHERS) {
    test(`words that do not come: the app says so and stays as it is, and the next tap gets them: ${language}`, async ({
      page,
    }) => {
      const words = `**/assets/${language}-*.js`;
      await page.route(words, (route) => route.abort());
      await page.goto('/');
      await nameOn(page, language).click();
      await expect(page.getByRole('alert')).toHaveText(texts.en.error_no_internet);
      await expectIn(page, 'en');
      await page.unroute(words);
      await nameOn(page, language).press('Enter'); // a tap at the same place has to wait for a moment
      await expectIn(page, language);
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
  }
});
