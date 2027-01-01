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
  await page.getByRole('link', { name: 'My plan' }).click();
  await page.getByRole('link', { name: 'Add an exercise' }).click();
  await page.getByRole('button', { name: 'Hip', exact: true }).click();
  const take = page.getByRole('button', { name: /^Take these/ }).first();
  await take.click();
  await expect(page.getByRole('listitem')).not.toHaveCount(1);
  await expect(page).toHaveURL('/');
  expect(await behind()).toBe(home);
});

test('a slow phone needs a moment to go back: Stop still leads one step back, not two', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const go = history.go.bind(history);
    history.go = (steps) => void setTimeout(() => go(steps), 800);
  });
  await openApp(page);
  await create(page, 'Wrist curl');
  const start = page.getByRole('button', { name: 'Start' });
  const behind = () => page.evaluate(() => history.state.idx as number);
  const home = await behind();
  await start.click();
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.clock.runFor(1000); // a question takes no answer at first
  const name = page.getByRole('heading', { level: 1, name: 'Wrist curl' });
  await page.getByRole('dialog').getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(name).toBeVisible(); // the screen stays until the next one is there
  await expect(start).toBeVisible();
  await page.clock.runFor(3000);
  expect(await behind()).toBe(home);
  await expect(start).toBeVisible();
});

test('from a pause to the result: the plan is not there for a moment in between', async ({
  page,
}) => {
  await openApp(page);
  await create(page, 'Wrist curl');
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '2 of 2');
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await page.clock.runFor(1000);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.clock.runFor(1000);
  await page.evaluate(() => {
    const titles: string[] = [];
    Object.assign(window, { titles });
    new MutationObserver(() =>
      titles.push(document.querySelector('h1')?.textContent ?? ''),
    ).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await page.getByRole('button', { name: 'End and save' }).click();
  await expect(page.getByText('You did 50% of your plan.')).toBeVisible();
  const seen = await page.evaluate(() => (window as unknown as { titles: string[] }).titles);
  expect([...new Set(seen)]).toEqual(['Good work']);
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
