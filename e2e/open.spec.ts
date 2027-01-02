import { expect, test as plain } from '@playwright/test';
import { expectFirstPage, standsOut, test } from './helpers';
import { phone, texts } from './phone';

test('opens again without internet', async ({ page, context, browserName }) => {
  test.skip(
    browserName === 'webkit',
    'Playwright cannot switch the internet off for a WebKit service worker',
  );
  await page.goto('/');
  await expectFirstPage(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await context.setOffline(true);
  await page.goto('/progress');
  await expect(page.getByRole('heading', { level: 1, name: 'My progress' })).toBeVisible();
  await page.goto('/');
  await expectFirstPage(page);
});

// The usual test would fail because of the mistakes that the app meets here.
plain('a browser that keeps nothing: the app says so, and tries again', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('has-room')) return;
    IDBFactory.prototype.open = () => {
      throw new DOMException('Internal error opening backing store', 'UnknownError');
    };
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(texts.en.broken);
  await expect(page.getByText(texts.en.save_failed)).toBeVisible();
  await page.evaluate(() => sessionStorage.setItem('has-room', 'yes'));
  await page.getByRole('button', { name: texts.en.try_again }).click();
  await expectFirstPage(page);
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

test('the pictures that a phone shows before it installs the app are there, as large as it was told', async ({
  page,
}) => {
  await page.goto('/');
  const wrong = await page.evaluate(async () => {
    const app = await (await fetch('/manifest.webmanifest')).json();
    const sizeOf = async ({ src }: { src: string }) => {
      const { width, height } = await createImageBitmap(await (await fetch(src)).blob());
      return `${width}x${height}`;
    };
    const all: { src: string; sizes: string }[] = [...app.icons, ...app.screenshots];
    const found = await Promise.all(all.map(sizeOf));
    return all.filter(({ sizes }, index) => found[index] !== sizes).map(({ src }) => src);
  });
  expect(wrong).toEqual([]);
});

test('a link that somebody shares has a picture, small enough for WhatsApp', async ({ page }) => {
  await page.goto('/');
  const said = (name: string) =>
    page.locator(`meta[property="og:${name}"]`).getAttribute('content');
  expect(await said('title')).toBe('Physio Jessie');
  expect(await said('description')).toMatch(/^Your home exercise guide/);
  const { pathname } = new URL((await said('image')) ?? '', page.url());
  const answer = await page.request.get(pathname);
  expect(answer.headers()['content-type']).toBe('image/jpeg');
  expect((await answer.body()).length).toBeLessThan(300_000);
  const size = await page.evaluate(async (address) => {
    const { width, height } = await createImageBitmap(await (await fetch(address)).blob());
    return [`${width}`, `${height}`];
  }, pathname);
  expect(size).toEqual([await said('image:width'), await said('image:height')]);
  const card = page.locator('meta[name="twitter:card"]');
  await expect(card).toHaveAttribute('content', 'summary_large_image'); // Telegram reads it, too
});

test('the tabs lead to the four main screens', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start without an account' }).click();
  for (const [tab, address, title] of [
    ['Progress', '/progress', 'My progress'],
    ['Me', '/me', 'Me'],
    ['Home', '/', 'Choose your first exercises'],
    ['Exercises', '/exercises', 'Exercises'],
  ] as const) {
    await page.getByRole('link', { name: tab, exact: true }).click();
    await expect(page).toHaveURL(address);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeAttached();
    await expect(page.getByRole('link', { name: tab, exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(await standsOut(page)).toEqual([tab]); // Jessie's name is as quiet as the others
  }
});

test('opens in the language of last time at once, without a flash of the other one', async ({
  page,
}) => {
  const { en, ml } = texts;
  await phone({ page, text: ml, language: 'ml' }, '/progress', { days: [0, 1] });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(ml.title_progress);
  /** Every text that is on the screen while the app opens, also for one moment only. */
  await page.addInitScript(() => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    new MutationObserver(() => {
      for (const each of document.querySelectorAll('nav a, h1')) seen.add(each.textContent ?? '');
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(ml.title_progress);
  const seen = await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]);
  expect(seen).toContain(ml.tab_exercises);
  expect(seen).not.toContain(en.tab_exercises);
  expect(seen).not.toContain(en.title_progress);
});

test('Home is drawn once when the app opens, and not again when the tabs come', async ({
  page,
}) => {
  await phone({ page, text: texts.en, language: 'en' }, '/', { mine: 2 });
  await page.addInitScript(() => {
    const titles: string[] = [];
    Object.assign(window, { titles });
    new MutationObserver((changes) => {
      for (const each of changes.flatMap(({ addedNodes }) => [...addedNodes])) {
        if (!(each instanceof Element)) continue;
        const title = each.matches('h1') ? each : each.querySelector('h1');
        if (title) titles.push(title.textContent);
      }
    }).observe(document, { childList: true, subtree: true });
  });
  // Which of the phone's tables answers first is different every time.
  for (let time = 0; time < 8; time++) {
    await page.reload();
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
    await expect(page.getByRole('navigation')).toBeVisible();
    const titles = () => (window as unknown as { titles: string[] }).titles;
    expect(await page.evaluate(titles)).toHaveLength(1);
  }
});
