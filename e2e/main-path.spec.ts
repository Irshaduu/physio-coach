import { expect, test } from '@playwright/test';
import {
  allSent,
  createShort,
  internet,
  MALAYALAM,
  newName,
  onServer,
  openApp,
  PASSWORD,
  photo,
  runUntil,
} from './helpers';

test('somebody new: create, start, finish two workouts, see the score', async ({ page }) => {
  await openApp(page);
  await page.getByRole('link', { name: 'Create my first workout' }).click();
  await createShort(page, 'Wrist curl', { picture: await photo(page) });
  await page.getByRole('link', { name: 'Add a workout' }).click();
  await createShort(page, 'Finger stretch');

  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { name: 'Wrist curl' })).toBeVisible();
  await runUntil(page, '/done');
  await expect(page.getByText('You did 100% of your list.')).toBeVisible();
  await page.getByRole('link', { name: 'Done' }).click();
  await expect(page.getByText('1 of 1 session done')).toBeVisible();

  await allSent(page);
  const saved = await onServer(page);
  expect(saved.me.is_guest).toBe(true);
  expect(saved.workouts.map((each) => [each.name, !!each.photo_url]).sort()).toEqual([
    ['Finger stretch', false],
    ['Wrist curl', true],
  ]);
  expect(saved.sessions).toMatchObject([{ done: 4, target: 4 }]);
});

test('the same in Malayalam', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, locale: 'ml-IN' });
  const page = await context.newPage();
  await openApp(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ml');
  await page.locator('a[href="/new"]').first().click();
  await createShort(page, 'കൈ വ്യായാമം', { text: MALAYALAM, picture: await photo(page) });
  await page.getByRole('button', { name: 'തുടങ്ങുക' }).click();
  await runUntil(page, '/done');
  await page.locator('a[href="/progress"]').click();
  await expect(page.getByText('100%').first()).toBeVisible();
  await allSent(page);
  const saved = await onServer(page);
  expect(saved.workouts).toMatchObject([{ name: 'കൈ വ്യായാമം', photo_url: expect.any(String) }]);
  expect(saved.sessions).toMatchObject([{ done: 2, target: 2 }]);
  await context.close();
});

test('without internet from the first tap to the last, then online: saved once', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Playwright cannot switch the internet off for a WebKit service worker',
  );
  await openApp(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await internet(context, false);
  await page.getByRole('link', { name: 'Create my first workout' }).click();
  await createShort(page, 'Wrist curl', { picture: await photo(page) });
  await page.goto('/'); // closed and opened again
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '/done');

  await internet(context, true);
  await allSent(page);
  const saved = await onServer(page);
  expect(saved.workouts).toMatchObject([{ name: 'Wrist curl', photo_url: expect.any(String) }]);
  expect(saved.sessions).toMatchObject([{ done: 2, target: 2 }]);
  expect(saved.list).toHaveLength(1);
});

test('a guest saves, signs in on a second phone, signs out, and deletes everything', async ({
  page,
  browser,
  baseURL,
}) => {
  const username = newName();
  await openApp(page);
  await page.getByRole('link', { name: 'Create my first workout' }).click();
  await createShort(page, 'Wrist curl', { picture: await photo(page) });
  await page.getByRole('link', { name: 'Me', exact: true }).click();
  await page.getByRole('link', { name: 'Save my progress' }).click();
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Save my progress' }).click();
  await expect(page.getByText('Your progress is safe')).toBeVisible();

  const second = await (await browser.newContext({ baseURL })).newPage();
  await openApp(second);
  await second.getByRole('link', { name: 'Create my first workout' }).click();
  await createShort(second, 'Made on the second phone');
  await second.goto('/sign-in');
  await second.getByLabel('Username').fill(username);
  await second.getByLabel('Password', { exact: true }).fill('not the password');
  await second.getByRole('button', { name: 'Sign in' }).click();
  await expect(second.getByText('The username or the password is wrong.')).toBeVisible();
  await second.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await second.getByRole('button', { name: 'Sign in' }).click();
  await expect(second.getByRole('link', { name: 'Wrist curl' })).toBeVisible();
  await expect(second.getByRole('link', { name: 'Made on the second phone' })).toBeVisible();
  await expect(second.getByRole('link', { name: 'Wrist curl' }).locator('img')).toBeVisible();

  await second.getByRole('link', { name: 'Me', exact: true }).click();
  await second.getByRole('button', { name: 'Sign out' }).click();
  await expect(second.getByRole('link', { name: 'Create my first workout' })).toBeVisible();
  await expect(second.getByText('Wrist curl')).toHaveCount(0);

  await page.goto('/me');
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await page.getByRole('button', { name: 'Yes, delete' }).click();
  await expect(page.getByRole('link', { name: 'Create my first workout' })).toBeVisible();
  await second.goto('/sign-in');
  await second.getByLabel('Username').fill(username);
  await second.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await second.getByRole('button', { name: 'Sign in' }).click();
  await expect(second.getByText('The username or the password is wrong.')).toBeVisible();
  await second.context().close();
});

test('the demo shows ten days of progress, and leaves nothing behind', async ({ page }) => {
  await openApp(page, '/demo');
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await page.getByRole('link', { name: 'Progress' }).click();
  await expect(page.getByRole('img', { name: /Scores of 10 days/ })).toBeVisible();
  await page.getByRole('link', { name: 'Me', exact: true }).click();
  await page.getByRole('button', { name: 'Leave the demo' }).click();
  await expect(page.getByRole('link', { name: 'Create my first workout' })).toBeVisible();
});

test('closed in the middle of a workout: Continue goes on where it was', async ({ page }) => {
  await openApp(page);
  await page.getByRole('link', { name: 'Create my first workout' }).click();
  await createShort(page, 'Wrist curl');
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '2 of 2 times');
  await page.goto('/');
  await page.getByRole('button', { name: /Continue.*Wrist curl.*1 of 2/ }).click();
  await runUntil(page, '/done');
  await expect(page.getByText('You did 100% of your list.')).toBeVisible();
});
