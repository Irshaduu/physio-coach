import { expect, type Locator, type Page, test } from '@playwright/test';
import { create, runUntil } from './helpers';
import { exercise } from './phone';

const AGAIN = 600; // from then on a tap is meant

/** Where a finger lands: not the middle, because there two tabs meet. */
async function placeOf(what: Locator): Promise<[number, number]> {
  const box = await what.boundingBox();
  if (!box) throw new Error('Not on the screen');
  return [box.x + box.width / 4, box.y + box.height / 2];
}

async function tapTwice(page: Page, what: Locator, between = 100) {
  const place = await placeOf(what);
  await page.touchscreen.tap(...place);
  await page.waitForTimeout(between);
  await page.touchscreen.tap(...place);
}

test('a double tap on Create opens Today, and one tap later the tabs work', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Make my own exercise' }).click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Wrist curl');
  const place = await placeOf(page.getByRole('button', { name: 'Create', exact: true }));

  await page.mouse.click(...place);
  await page.waitForURL('/');
  await page.mouse.click(...place); // here lies a tab now
  await page.waitForTimeout(AGAIN);
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Wrist curl' })).toBeVisible();

  await page.mouse.click(...place);
  await expect(page).toHaveURL('/exercises');
});

test('a double tap on a part of the body and on + does it once', async ({ page }) => {
  await page.goto('/exercises');
  await tapTwice(page, page.getByRole('button', { name: 'Upper back' }));
  await expect(page.getByRole('heading', { name: /^Upper back \d+$/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^In your plan/ })).toHaveCount(0);

  await page.waitForTimeout(AGAIN);
  const { name } = exercise('cat-cow');
  const add = page.getByRole('button', { name: `Add to my plan: ${name}` });
  await add.scrollIntoViewIfNeeded();
  await tapTwice(page, add);
  const added = page.getByRole('button', { name: `In your plan: ${name}` });
  await page.waitForTimeout(AGAIN);
  await expect(added).toBeVisible();
  await added.click(); // a tap of its own takes it off
  await expect(add).toBeVisible();
});

test('a double tap on Stop does not end the session', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await create(page, 'Wrist curl');
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '2 of 2'); // something to lose
  await tapTwice(page, page.getByRole('button', { name: 'Stop', exact: true }), 300);
  await expect(page.getByRole('dialog', { name: 'Stop this session?' })).toBeVisible();
  await page.waitForTimeout(AGAIN);
  await expect(page.getByRole('dialog', { name: 'Stop this session?' })).toBeVisible();
  await page.getByRole('button', { name: 'End and save' }).click(); // a tap of its own ends it
  await expect(page.getByText('You did 50% of your plan.')).toBeVisible();
});
