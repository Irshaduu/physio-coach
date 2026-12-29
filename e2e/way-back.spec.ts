import { expect } from '@playwright/test';
import { create, openApp, runUntil, test } from './helpers';

test('the phone’s back key pauses, and never leads to the same page twice', async ({ page }) => {
  await openApp(page, '/progress');
  await page.goto('/');
  await create(page, 'Wrist curl');
  const steps = () => page.evaluate(() => history.length);
  const before = await steps();
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '1 of 2');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.clock.runFor(1000); // the large button is at the same place
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await page.clock.runFor(1000);
  await page.getByRole('button', { name: 'Continue' }).click();
  await runUntil(page, '/done');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  expect(await steps()).toBeLessThanOrEqual(before + 1); // only the step forward to the session

  /** How many pages lie behind this one. */
  const behind = () => page.evaluate(() => history.state.idx as number);
  const home = await behind();
  await page.getByRole('link', { name: 'Add an exercise' }).click();
  await page.getByRole('button', { name: 'Hip', exact: true }).click();
  const take = page.getByRole('button', { name: /^Take these/ }).first();
  await take.click();
  await expect(page.getByRole('listitem')).not.toHaveCount(1);
  await expect(page).toHaveURL('/');
  expect(await behind()).toBe(home);
});

test('closed in the middle of a session: Continue goes on where it was', async ({ page }) => {
  await openApp(page);
  await create(page, 'Wrist curl');
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '2 of 2');
  await page.reload(); // still the address of the session
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await expect(page.getByText('2 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await runUntil(page, '/done');
  await expect(page.getByText('You did 100% of your plan.')).toBeVisible();
});
