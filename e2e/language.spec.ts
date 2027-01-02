import { expect, type Page } from '@playwright/test';
import { LANGUAGES } from '../web/src/text/languages';
import { nameOf } from '../web/src/text/texts';
import { createShort, expectFirstPage, newName, PASSWORD, test } from './helpers';
import {
  ALL,
  answers,
  exercise,
  hour,
  type Language,
  paused,
  phase,
  phone,
  run,
  texts,
} from './phone';

/** The words of each language are a file of their own, except those in English. */
const OTHERS = ALL.filter((language) => language !== 'en');
const nameOn = (page: Page, language: Language) =>
  page.getByRole('button', { name: LANGUAGES[language].name, exact: true });
const expectIn = (page: Page, language: Language) =>
  expect(page.getByRole('heading', { level: 1 })).toHaveText(texts[language].welcome_title);

for (const language of ALL) {
  test(`a new phone in this language opens in it, and shows no other for a moment: ${language}`, async ({
    browser,
    baseURL,
  }) => {
    const { locale } = LANGUAGES[language];
    const context = await browser.newContext({ baseURL, locale });
    const page = await context.newPage();
    await page.addInitScript(() => {
      const seen = new Set<string>();
      Object.assign(window, { seen });
      new MutationObserver(() => {
        for (const { textContent } of document.querySelectorAll('h1')) seen.add(textContent);
      }).observe(document, { childList: true, subtree: true, characterData: true });
    });
    await page.goto('/');
    await expectIn(page, language);
    const seen = await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]);
    expect(seen).toEqual([texts[language].welcome_title]);
    await context.close();
  });
}

test('in the middle of a session: it goes on at the same place, and the coach speaks the new language at once', async ({
  page,
}) => {
  const { en, ml } = texts;
  const quad = exercise('quad-set');
  await page.clock.install({ time: hour(10) });
  await paused({ page, text: en, language: 'en' }, { ready: [quad.slug, 'heel-drop'] });
  await expect(page.getByText(en.workout_of(1, 2))).toBeVisible();
  await expect(page.getByText(`${en.times_of(2, 4)}, ${en.side_of(1)}`)).toBeVisible();

  await page.getByRole('button', { name: `${en.language}: English` }).click();
  await nameOn(page, 'ml').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(ml.paused);
  await expect(page.getByText(`${ml.times_of(2, 4)}, ${ml.side_of(1)}`)).toBeVisible();
  const spoken: string[] = [];
  page.on('request', (sound) => spoken.push(...(/\/voice\/\w+/.exec(sound.url()) ?? [])));
  await page.clock.runFor(1000); // Continue may lie where the last tap was
  await page.getByRole('button', { name: ml.continue, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(nameOf(quad, 'ml'));
  await run(page, phase(page, ml.hold, 3));
  await expect(page.getByText(ml.times_of(2, 4))).toBeVisible();
  await run(page, phase(page, ml.relax, 3));
  expect(new Set(spoken)).toEqual(new Set(['/voice/ml']));
});

test('whoever closes the app in the moment of the tap has the new language the next time, and for good', async ({
  page,
}) => {
  await page.goto('/');
  await nameOn(page, 'ml').evaluate((button: HTMLElement) => {
    button.click();
    new MutationObserver(() => window.location.reload()).observe(document.documentElement, {
      attributeFilter: ['lang'],
    });
  });
  await page.waitForEvent('load');
  await expectIn(page, 'ml');
  /** What the phone's tables have: from there the server and the other phones get it. */
  const kept = () =>
    page.evaluate(
      () =>
        new Promise((done) => {
          const open = indexedDB.open('physiocoach');
          open.onsuccess = () => {
            const me = open.result.transaction('settings').objectStore('settings').get('me');
            me.onsuccess = () => {
              open.result.close();
              done(me.result?.value.language);
            };
          };
        }),
    );
  await expect.poll(kept).toBe('ml');
  await expectIn(page, 'ml');
});

test('another tab changes it while a form is half filled: every text changes, and nothing typed is lost', async ({
  page,
  context,
}) => {
  await phone({ page, text: texts.en, language: 'en' }, '/new');
  const name = page.locator('#name');
  await name.fill('Wrist curl');
  const second = await context.newPage();
  await second.goto('/me');
  await second.getByRole('button', { name: 'Language: English' }).click();
  await nameOn(second, 'id').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(texts.id.title_new);
  await expect(page.getByRole('button', { name: texts.id.create, exact: true })).toBeVisible();
  await expect(name).toHaveValue('Wrist curl');
});

test('whoever signs out stays in the language, and so does who signs in again', async ({
  page,
}) => {
  const text = texts.ml;
  await page.goto('/');
  await nameOn(page, 'ml').click();
  await page.getByRole('button', { name: text.no_account }).click();
  await page.getByRole('link', { name: text.welcome_own, exact: true }).click();
  await createShort(page, 'Wrist curl', { language: 'ml' });
  const username = newName();
  const enter = async (button: string) => {
    await page.locator('#username').fill(username);
    await page.locator('#password').fill(PASSWORD);
    await page.getByRole('button', { name: button, exact: true }).click();
  };
  await page.goto('/save');
  await enter(text.title_account);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(text.saved_title);
  await page.goto('/me');
  const seen = await page.evaluateHandle(() => {
    const seen = new Set<string>();
    new MutationObserver(() => seen.add(document.documentElement.lang)).observe(document, {
      ...{ childList: true, subtree: true, characterData: true, attributes: true },
    });
    return seen;
  });
  await page.getByRole('button', { name: text.sign_out, exact: true }).click();
  await expectIn(page, 'ml');
  await page.getByRole('link', { name: text.title_sign_in }).click();
  await enter(text.title_sign_in);
  await expect(page.getByRole('link', { name: 'Wrist curl' })).toBeVisible();
  expect(await seen.evaluate((all) => [...all])).toEqual(['ml']);
});

test('on the very first visit all languages are on the phone soon, and work without internet', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Playwright cannot switch the internet off for a WebKit service worker',
  );
  await page.goto('/');
  await expectFirstPage(page);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  for (const language of [...OTHERS, 'en'] as const) {
    await nameOn(page, language).click();
    await expectIn(page, language);
    await page.reload();
    await expectIn(page, language);
  }
});

test('the coach answers without internet, also when nobody has asked before', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Playwright cannot switch the internet off for a WebKit service worker',
  );
  await page.goto('/');
  await expectFirstPage(page);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await nameOn(page, 'ml').click();
  await expectIn(page, 'ml');
  await page.goto('/exercises');
  await page.getByRole('button', { name: texts.ml.jessie_here }).click();
  const field = page.getByRole('textbox', { name: answers.ml.page.question });
  await field.fill('muttu vedana');
  await field.press('Enter');
  const card = page.getByRole('dialog');
  await expect(card.getByRole('heading')).toHaveText(answers.ml.body.pain.question);
  await expect(card.locator('a[href="/exercises?part=knee"]')).toBeVisible();
  await expect(card.locator('img[src*="/jessie/"]').first()).toBeVisible(); // only when it has come
});

test.describe('on a bad line', () => {
  test.use({ serviceWorkers: 'block' });

  test('two quick taps on two languages: the newest wins, whichever words come first', async ({
    page,
  }) => {
    let come = () => {};
    const slow = new Promise<void>((go) => {
      come = go;
    });
    await page.route('**/assets/ml-*.js', async (route) => {
      await slow;
      await route.continue();
    });
    await page.goto('/');
    await nameOn(page, 'ml').click();
    await expect(nameOn(page, 'ml')).toHaveAttribute('aria-busy', 'true');
    await nameOn(page, 'id').click();
    await expectIn(page, 'id');
    const words = page.waitForResponse('**/assets/ml-*.js');
    come();
    await (await words).finished();
    await page.evaluate(() => new Promise((done) => setTimeout(done, 300))); // it had its chance
    await expectIn(page, 'id');
  });

  for (const language of OTHERS) {
    test(`words that do not come: the app says so and stays as it is, and the next tap gets them: ${language}`, async ({
      page,
    }) => {
      const words = `**/assets/${language}-*.js`;
      await page.route(words, (route) => route.abort());
      await page.goto('/');
      await nameOn(page, language).click();
      await expect(page.getByRole('alert')).toHaveText(texts.en.error_no_internet);
      await expectIn(page, 'en');
      await page.unroute(words);
      await nameOn(page, language).press('Enter'); // a tap at the same place has to wait for a moment
      await expectIn(page, language);
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
  }
});
