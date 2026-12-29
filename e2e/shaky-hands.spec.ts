import { expect, type Locator, type Page } from '@playwright/test';
import { create, openApp, runUntil, test } from './helpers';
import { exercise } from './phone';

const MEANT = 1100; // so much later a tap is meant, everywhere

type Place = [x: number, y: number];
async function placeOf(what: Locator, across = 1 / 2): Promise<Place> {
  const box = await what.boundingBox();
  if (!box) throw new Error('Not on the screen');
  return [box.x + box.width * across, box.y + box.height / 2];
}

/** The words on whatever lies at this place now. */
const wordsAt = (page: Page, place: Place) =>
  page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.textContent, place);

/** From now on the app's clock goes on only with the test, so pauses are exact on a slow computer. */
async function holdClock(page: Page): Promise<void> {
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + MEANT);
}

/** Waits for what a tap does at once. The clock goes on by as little as the phone's tables need. */
async function expectSoon(page: Page, what: Locator): Promise<void> {
  const isThere = async () => {
    await page.clock.runFor(5);
    return what.isVisible();
  };
  await expect.poll(isThere, { intervals: [20] }).toBe(true);
}

/** Touches the same place again after a pause. */
async function touchAgain(page: Page, place: Place, pause: number): Promise<void> {
  await page.clock.runFor(pause);
  await page.touchscreen.tap(...place);
}

test('a double tap on Create opens Home, and one tap later the tabs work', async ({ page }) => {
  await openApp(page, '/exercises');
  await page.getByRole('link', { name: 'Make my own exercise' }).click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Wrist curl');
  // Not in the middle, because there two tabs meet.
  const place = await placeOf(page.getByRole('button', { name: 'Create', exact: true }), 1 / 4);
  await holdClock(page);
  await page.touchscreen.tap(...place);
  await expectSoon(page, page.getByRole('link', { name: 'Wrist curl' }));
  await touchAgain(page, place, 300); // here lies a tab now
  await expect(page).toHaveURL('/');
  await touchAgain(page, place, MEANT);
  await expect(page).toHaveURL('/exercises');
});

test('a double tap on a part of the body and on + does it once', async ({ page }) => {
  await openApp(page, '/exercises');
  const part = await placeOf(page.getByRole('button', { name: 'Knee', exact: true }));
  await holdClock(page);
  await page.touchscreen.tap(...part);
  const all = page.getByRole('button', { name: /^Take these 5.*Knee, gentle start$/ });
  await expectSoon(page, all);
  expect(await wordsAt(page, part)).toMatch(/^Take these 5/);
  await touchAgain(page, part, 300);
  await page.clock.resume();
  await page.waitForTimeout(MEANT);
  await expect(all).toBeVisible();

  const { name } = exercise('seated-knee-extension');
  const add = page.getByRole('button', { name: `Add to my plan: ${name}` });
  const added = page.getByRole('button', { name: `In your plan: ${name}` });
  await add.scrollIntoViewIfNeeded();
  const place = await placeOf(add);
  await holdClock(page);
  await page.touchscreen.tap(...place);
  await expectSoon(page, added);
  await touchAgain(page, place, 300);
  await page.clock.resume();
  await page.waitForTimeout(MEANT);
  await expect(added).toBeVisible();
  await page.touchscreen.tap(...place); // a tap of its own takes it off
  await expect(add).toBeVisible();
});

test('a double tap on Start or on Pause is one tap: the other button is at the same place', async ({
  page,
}) => {
  await openApp(page);
  await create(page, 'Wrist curl');
  const place = await placeOf(page.getByRole('button', { name: 'Start' }));
  const isPaused = page.getByRole('heading', { name: 'Paused' });
  const pause = page.getByRole('button', { name: 'Pause' });
  await holdClock(page);
  await page.touchscreen.tap(...place);
  await expectSoon(page, pause);
  expect(await wordsAt(page, place)).toMatch(/^$|Pause/);
  await touchAgain(page, place, 300);
  await page.clock.runFor(MEANT);
  await expect(pause).toBeVisible();
  await page.touchscreen.tap(...place);
  await expectSoon(page, isPaused);
  await touchAgain(page, place, 300);
  await page.clock.runFor(MEANT);
  await expect(isPaused).toBeVisible();
});

test('touching Stop two or three times does not end the session', async ({ page }) => {
  await openApp(page);
  await create(page, 'Wrist curl');
  await holdClock(page);
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '2 of 2'); // something to lose
  const place = await placeOf(page.getByRole('button', { name: 'Stop', exact: true }));
  const question = page.getByRole('dialog', { name: 'Stop this session?' });
  await page.touchscreen.tap(...place);
  await expectSoon(page, question);
  expect(await wordsAt(page, place)).toBe('Continue');
  await touchAgain(page, place, 300);
  await touchAgain(page, place, 400);
  await page.clock.runFor(MEANT);
  await expect(question).toBeVisible();

  await page.clock.resume();
  await page.getByRole('button', { name: 'End and save' }).click(); // a tap of its own ends it
  await expect(page.getByText('You did 50% of your plan.')).toBeVisible();
});
