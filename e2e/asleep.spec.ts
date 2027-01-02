import { expect, type Page, test } from '@playwright/test';
import { openApp, runUntil } from './helpers';
import { texts } from './phone';

/**
 * While an app is asleep, a phone may cut it off from its tables. iPhones up to iOS 26 give them only to a
 * page that is loaded again, and say so. Not the usual test: the browser writes that into the console.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const open = IDBFactory.prototype.open;
    const tables: IDBDatabase[] = [];
    let isCutOff = false;
    IDBFactory.prototype.open = function (...name) {
      if (isCutOff) {
        const words = 'Connection to Indexed Database server lost. Refresh the page to try again';
        throw new DOMException(words, 'UnknownError');
      }
      const request = open.apply(this, name);
      request.addEventListener('success', () => tables.push(request.result));
      return request;
    };
    const cutOff = () => {
      isCutOff = true;
      for (const each of tables) {
        each.close();
        each.dispatchEvent(new Event('close'));
      }
    };
    Object.assign(window, { cutOff });
  });
  await openApp(page);
  await page.getByRole('button', { name: 'Start without an account' }).click();
  await page.getByRole('button', { name: 'Neck', exact: true }).first().click();
  await page
    .getByRole('button', { name: /^Take these 5/ })
    .first()
    .click();
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
  await page.clock.runFor(1100); // sooner, a tap at the same place would be thrown away
});

/** The phone wakes the app up, without its tables. */
const wakeUp = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { cutOff: () => void }).cutOff();
    document.dispatchEvent(new Event('visibilitychange'));
  });
/** Whether the page was loaded again since then. */
const isNew = (page: Page) => page.evaluate(() => performance.now() < 10_000);

test('a pause is still there, and Continue goes on with it', async ({ page }) => {
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await runUntil(page, '3 of 10');
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
  const loaded = page.waitForEvent('load');
  await wakeUp(page);
  await loaded;
  await page.getByRole('button', { name: 'Continue' }).click();
  await runUntil(page, '4 of 10');
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.reload();
  await expect(page.getByText('4 of 10')).toBeVisible(); // it can be saved again
});

test('a session that counts goes on, and the language can be changed in its pause', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await runUntil(page, '2 of 10');
  await wakeUp(page);
  await runUntil(page, '4 of 10');
  expect(await isNew(page)).toBe(false);

  const loaded = page.waitForEvent('load');
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.clock.runFor(1000);
  await loaded;
  // What was counted without the tables is gone. A phone does this while the app is asleep, and not here.
  await expect(page.getByText('2 of 10')).toBeVisible();
  await page.getByRole('button', { name: 'Language: English' }).click();
  await page.getByRole('button', { name: 'മലയാളം' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.clock.runFor(600); // a second tap at the same place would be thrown away
  await page.getByRole('button', { name: texts.ml.continue }).click();
  await expect(page).toHaveURL('/go');
});

test('a language that somebody chooses in that very moment stays', async ({ page }) => {
  await page.getByRole('link', { name: 'Me', exact: true }).click();
  await expect(page).toHaveURL('/me');
  await page.locator('main').getByRole('button', { name: 'English' }).click();
  await page.clock.runFor(11_000);
  await wakeUp(page);
  await page.clock.runFor(2000);
  expect(await isNew(page)).toBe(false); // the list is open

  const loaded = page.waitForEvent('load');
  await page.getByRole('dialog').getByRole('button', { name: 'മലയാളം' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(texts.ml.title_me);
  await page.clock.runFor(1000);
  await loaded;
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(texts.ml.title_me);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(texts.ml.title_me);
});
