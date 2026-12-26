import { expect, type Page, test } from '@playwright/test';
import { ml } from '../web/src/text/ml';
import { createShort, newName, openApp } from './helpers';
import type { Language } from './phone';
import { openState, STATES } from './states';

test.use({ viewport: { width: 360, height: 640 }, timezoneId: 'UTC', serviceWorkers: 'block' });

async function open(page: Page, name: string, language: Language = 'en') {
  const state = STATES.find((each) => each.name === name);
  if (!state) throw new Error(`No state "${name}"`);
  await openState(page, language, state);
}

/** Text twice as large, as people set it on their phone. */
async function largeText(page: Page) {
  const phone = await page.context().newCDPSession(page);
  await phone.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 32 } });
}

test('after a question the focus is back where it was', async ({ page }) => {
  await open(page, 'coach hold');
  const stop = page.getByRole('button', { name: 'Stop', exact: true });
  await stop.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(stop).toBeFocused();
});

for (const name of ['workouts 9', 'new numbers']) {
  test(`with the keyboard, nothing hides behind the buttons at the bottom: ${name}`, async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'WebKit keeps no distance when the focus moves. Only a keyboard at an iPhone meets this',
    );
    await open(page, name);
    const hidden: string[] = [];
    for (let step = 0; step < 30; step++) {
      await page.keyboard.press('Tab');
      const behind = await page.evaluate(() => {
        const now = document.activeElement;
        if (!now || now === document.body) return 'the end';
        const { left, width, top, height } = now.getBoundingClientRect();
        const there = document.elementFromPoint(left + width / 2, top + height / 2);
        return now.contains(there) || there?.contains(now) ? '' : now.textContent;
      });
      if (behind === 'the end') break;
      if (behind) hidden.push(behind);
    }
    expect(hidden).toEqual([]);
  });
}

test('the first letter of a Malayalam name is not cut off in the ring', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, 'coach intro', 'ml');
  const cut = await page
    .getByText('കൈ', { exact: true })
    .evaluate(
      (letter) =>
        letter.getBoundingClientRect().width - (letter.parentElement as Element).clientWidth,
    );
  expect(cut).toBeLessThanOrEqual(0);
});

test('a deleted workout with a long name: the message still says what happened', async ({
  page,
}) => {
  await open(page, 'workouts undo');
  const below = await page
    .getByRole('status')
    .locator('span')
    .evaluate((message) => {
      const text = message.firstChild as Text;
      const words = document.createRange();
      const at = text.data.toLowerCase().indexOf('off your list');
      words.setStart(text, at);
      words.setEnd(text, at + 13);
      return words.getBoundingClientRect().bottom - message.getBoundingClientRect().bottom;
    });
  expect(below).toBeLessThanOrEqual(1);
});

test('a password of only numbers: the message says that this is the reason', async ({ page }) => {
  await openApp(page);
  await page.getByRole('link', { name: 'Create my first workout' }).click();
  await createShort(page, 'Wrist curl');
  await page.goto('/save');
  await page.getByLabel('Username').fill(newName());
  await page.getByLabel('Password', { exact: true }).fill('9847362510');
  await page.getByRole('button', { name: 'Save my progress' }).click();
  await expect(page.getByRole('alert')).toContainText('numbers');
});

test('Malayalam with very large text: Hold and the count of times are in sight', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Playwright can change the size of the text only in Chromium, and the layout depends on it',
  );
  await open(page, 'coach hold', 'ml');
  await largeText(page);
  const times = await page.getByText(ml.times_of(1, 4)).boundingBox();
  const pause = await page.getByRole('button', { name: ml.pause }).boundingBox();
  if (!times || !pause) throw new Error('Not on the screen');
  expect(times.y + times.height).toBeLessThanOrEqual(pause.y);
});

test('after a refused password the button to try again is still in sight', async ({ page }) => {
  await open(page, 'save weak password', 'ml');
  await expect(page.getByRole('button', { name: ml.title_save })).toBeInViewport({ ratio: 1 });
});
