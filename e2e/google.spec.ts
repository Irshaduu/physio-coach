import { expect, type Page } from '@playwright/test';
import { expectFirstPage, openApp, test } from './helpers';
import { googleIsOn } from './phone';

const leadTo = (address: string) => ({
  contentType: 'text/html',
  body: `<script>location.replace(${JSON.stringify(address)})</script>`,
});

/**
 * To Google and back with the app's own server. The test plays Google: its page leads back at once,
 * with these words in the address. What our server then asks Google is tested in test_google.py.
 */
async function answer(page: Page, words: (state: string) => Record<string, string>): Promise<void> {
  await page.addInitScript(googleIsOn);
  // Playwright does not see where the browser goes when a server sends it on, and then the test
  // would really be at Google. So a page of its own sends it on.
  await page.route('**/api/auth/google/start?*', async (route) => {
    const sent = (await route.fetch({ maxRedirects: 0 })).headers();
    const headers = { 'set-cookie': sent['set-cookie'] ?? '' };
    await route.fulfill({ ...leadTo(sent.location ?? ''), headers });
  });
  await page.route('https://accounts.google.com/**', (route) => {
    const asked = new URL(route.request().url()).searchParams;
    const back = new URL(asked.get('redirect_uri') ?? '');
    back.search = new URLSearchParams(words(asked.get('state') ?? '')).toString();
    return route.fulfill(leadTo(back.href));
  });
  await openApp(page);
  const asked = page.waitForRequest('https://accounts.google.com/**');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  const { searchParams } = new URL((await asked).url());
  expect(Object.fromEntries(searchParams)).toMatchObject({
    response_type: 'code',
    scope: 'openid profile', // never the email
    hl: 'en',
  });
}

test('somebody changes their mind at Google: the first page is there again, without a word', async ({
  page,
}) => {
  await answer(page, (state) => ({ error: 'access_denied', state }));
  await expect(page).toHaveURL('/');
  await expectFirstPage(page);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('an answer that belongs to somebody else is refused, and nothing is lost', async ({
  page,
}) => {
  await answer(page, () => ({ code: 'a-code', state: 'of-somebody-else' }));
  await expect(page.getByRole('alert')).toHaveText(
    'Signing in with Google did not work. Please try again.',
  );
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await page.getByRole('link', { name: 'Go to Home' }).click();
  await expectFirstPage(page);
});
