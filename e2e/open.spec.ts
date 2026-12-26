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

test('the app can read from its server and write to it', async ({ page }) => {
  await page.goto('/');
  const [health, write] = await page.evaluate(async () => {
    const health = await (await fetch('/api/health')).json();
    await fetch('/api/csrf');
    const token = document.cookie.match(/csrftoken=(\w+)/)?.[1] ?? '';
    const guest = {
      id: '6f1c2f4e-0000-4000-8000-000000000000',
      secret: 's'.repeat(64),
      language: 'en',
    };
    const write = await fetch('/api/auth/guest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token },
      body: JSON.stringify(guest),
    });
    return [health, write.status];
  });
  expect(health).toEqual({ ok: true });
  expect(write).not.toBe(403);
});

test('the tabs lead to the three main screens', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Progress' }).click();
  await expect(page).toHaveURL('/progress');
  await page.getByRole('link', { name: 'Me', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Me' })).toBeVisible();
});

test('every screen passes the accessibility check and the security policy', async ({ page }) => {
  const refused: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) refused.push(message.text());
  });
  for (const address of SCREENS) {
    await page.goto(address);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    const serious = violations.filter((each) =>
      ['serious', 'critical'].includes(each.impact ?? ''),
    );
    expect(serious.map((each) => `${address}: ${each.id}`)).toEqual([]);
  }
  expect(refused).toEqual([]);
});
