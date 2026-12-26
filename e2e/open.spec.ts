import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const SCREENS = [
  '/',
  '/new',
  '/ready',
  '/go',
  '/done',
  '/progress',
  '/me',
  '/save',
  '/sign-in',
  '/demo',
];

test('opens again without internet', async ({ page, context, browserName }) => {
  test.skip(
    browserName === 'webkit',
    'Playwright cannot switch the internet off for a WebKit service worker',
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await context.setOffline(true);
  await page.goto('/progress');
  await expect(page.getByRole('heading', { level: 1, name: 'My progress' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Workouts' })).toBeVisible();
});

test('the app reaches its server', async ({ page }) => {
  await page.goto('/');
  const answer = await page.evaluate(async () => (await fetch('/api/health')).json());
  expect(answer).toEqual({ ok: true });
});

test('the tabs lead to the three main screens', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Progress' }).click();
  await expect(page).toHaveURL('/progress');
  await page.getByRole('link', { name: 'Me', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Me' })).toBeVisible();
});

test('every screen passes the accessibility check', async ({ page }) => {
  for (const address of SCREENS) {
    await page.goto(address);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    const serious = violations.filter((each) =>
      ['serious', 'critical'].includes(each.impact ?? ''),
    );
    expect(serious.map((each) => `${address}: ${each.id}`)).toEqual([]);
  }
});
