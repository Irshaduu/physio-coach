import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { openedTwice, type Rule, saveAs, test } from './bad-line';
import { create, expectFirstPage, newName, openApp, runUntil } from './helpers';

/** From now on the host has a newer version of the app. */
const newer: Rule = (question) => {
  if (question !== 'GET /sw.js') return;
  const worker = readFileSync(resolve(__dirname, '../web/dist/sw.js'), 'utf8');
  return (answer) =>
    answer.writeHead(200, { 'Content-Type': 'text/javascript' }).end(`${worker}\n// newer`);
};

test('an update waits for a tap, also when the tap comes in another tab', async ({
  page,
  line,
  context,
}) => {
  await page.goto(line.address);
  await create(page, 'Wrist curl');
  await openedTwice(page);
  line.rule = newer;
  await page.goto(`${line.address}/me`);
  await expect(page.getByText('A new version is ready.')).toBeVisible();
  await page.getByRole('link', { name: 'Home' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();

  const second = await context.newPage();
  await second.goto(`${line.address}/me`);
  await expect(second.getByText('A new version is ready.')).toBeVisible();
  const reloaded = page.waitForEvent('load', { timeout: 1500 }).then(
    () => true,
    () => false,
  );
  await second.getByRole('button', { name: 'Update now' }).click();
  await expect(second.getByText('A new version is ready.')).toHaveCount(0);
  expect(await reloaded).toBe(false); // it would stop the session
});

/** Another app is in front now, or the phone is locked. Loading the page again ends that. */
const lookAway = (page: Page) =>
  page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
/** Whether the app loads itself again in the next moment. */
const loads = (page: Page) =>
  page.waitForEvent('load', { timeout: 1500 }).then(
    () => true,
    () => false,
  );

test('an update comes by itself when nobody looks, and never where something would be lost', async ({
  page,
  line,
}) => {
  await page.goto(line.address);
  await create(page, 'Wrist curl');
  await openedTwice(page);
  line.rule = newer;
  await page.goto(`${line.address}/me`);
  await expect(page.getByText('A new version is ready.')).toBeVisible();

  const untouched = loads(page);
  await page.getByRole('button', { name: 'Jessie here' }).click();
  await lookAway(page); // her card is open
  expect(await untouched).toBe(false);
  await page.keyboard.press('Escape');

  await page.getByRole('link', { name: 'Home' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  const counting = loads(page);
  await lookAway(page);
  expect(await counting).toBe(false);

  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
  const paused = loads(page);
  await lookAway(page);
  expect(await paused).toBe(true);
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible(); // all of it is still there
  await page.getByRole('link', { name: 'Me', exact: true }).click();
  await expect(page.getByLabel('My name')).toBeVisible();
  await expect(page.getByText('A new version is ready.')).toHaveCount(0);
});

/** The new version is on the phone. */
const isWaiting = (page: Page) =>
  page.evaluate(() => navigator.serviceWorker.getRegistration().then((app) => !!app?.waiting));

test('an update comes by itself after a session, where most people leave the app, and the result stays', async ({
  page,
  line,
}) => {
  await openApp(page, line.address);
  await create(page, 'Wrist curl');
  await openedTwice(page);
  line.rule = newer;
  await page.goto(line.address);
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '/done');
  const result = page.getByRole('heading', { name: 'All done. Well done!' });
  await expect(result).toBeVisible();
  await expect.poll(() => isWaiting(page)).toBe(true);

  const loaded = loads(page);
  await lookAway(page);
  await page.clock.runFor(1000);
  expect(await loaded).toBe(true);
  expect(await isWaiting(page)).toBe(false); // it is the new one now
  await expect(result).toBeVisible();
  await expect(page.getByText('You did 100% of your plan.')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
});

test('a tab that was left behind has the new version, too, as soon as nobody looks at it', async ({
  page,
  line,
  context,
}) => {
  await page.goto(line.address);
  await create(page, 'Wrist curl');
  await openedTwice(page);
  line.rule = newer;
  await page.goto(`${line.address}/me`);
  await expect(page.getByText('A new version is ready.')).toBeVisible();
  const second = await context.newPage();
  await second.goto(`${line.address}/me`);
  await second.getByRole('button', { name: 'Update now' }).click();
  await expect(page.getByText('A new version is ready.')).toHaveCount(0); // it is there, but not in this tab

  await page.getByRole('link', { name: 'Home' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  const counting = loads(page);
  await lookAway(page);
  expect(await counting).toBe(false);
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
  const paused = loads(page);
  await lookAway(page);
  expect(await paused).toBe(true);
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
  const again = loads(page);
  await lookAway(page);
  expect(await again).toBe(false); // once is enough
});

test('a new version is found soon after the browser was opened, also while the coach moves', async ({
  playwright,
  launchOptions,
  browserName,
  line,
}, testInfo) => {
  test.skip(browserName === 'webkit', 'Playwright cannot close this one and open it again');
  const open = async () => {
    const browser = await playwright.chromium.launchPersistentContext(testInfo.outputPath('kept'), {
      ...launchOptions,
      reducedMotion: 'no-preference',
    });
    const page = browser.pages()[0] ?? (await browser.newPage());
    await page.goto(line.address);
    return { browser, page, start: page.getByRole('button', { name: 'Start', exact: true }) };
  };
  const before = await open();
  await before.page.getByRole('button', { name: 'Start without an account' }).click();
  await before.page.getByRole('button', { name: 'Knee', exact: true }).first().click();
  const sets = before.page.getByRole('button', { name: /^Take these/ });
  await sets.first().click();
  await expect(before.start).toBeVisible();
  await openedTwice(before.page);
  await before.browser.close();

  line.rule = newer;
  const { browser, page, start } = await open();
  await expect(start).toBeVisible();
  // Chromium itself asks only when nothing has moved for half a minute.
  await expect.poll(() => isWaiting(page), { timeout: 12_000 }).toBe(true);
  await browser.close();
});

test('signed out in one tab while another one counts: the next person sees nothing of it', async ({
  page,
  line,
  context,
}) => {
  await openApp(page, line.address);
  await create(page, 'A private name');
  await saveAs(page, line.address, newName());
  await page.goto(line.address);
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '1 of 2');
  const second = await context.newPage();
  await second.goto(`${line.address}/me`);
  await second.getByRole('button', { name: 'Sign out' }).click();
  await expectFirstPage(second);
  for (let step = 0; step < 60; step++) await page.clock.runFor(500); // the first tab goes on

  await second.goto(`${line.address}/progress`);
  await expect(
    second.getByText('After your first session you can see your progress here'),
  ).toBeVisible();
  await second.goto(line.address);
  await expectFirstPage(second);
  await expect(second.getByText('A private name')).toHaveCount(0);
});
