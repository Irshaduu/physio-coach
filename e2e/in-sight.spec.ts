import { expect, type Locator } from '@playwright/test';
import { test } from './helpers';
import { ALL, coach, phase, phone, run, texts } from './phone';

/** In sight, and not behind the buttons at the bottom. */
async function expectInSight(what: Locator) {
  await expect(what).toBeInViewport({ ratio: 0.98 }); // half a pixel is only rounding
  const free = await what.evaluate((element) => {
    const { left, width, top, height } = element.getBoundingClientRect();
    return element.contains(document.elementFromPoint(left + width / 2, top + height - 4));
  });
  expect(free).toBe(true);
}

/** Short words on buttons never break in the middle. */
async function expectOneLine(button: Locator) {
  const lines = await button.evaluate((element) => {
    const words = document.createRange();
    const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const tops = new Set<number>();
    while (texts.nextNode()) {
      words.selectNodeContents(texts.currentNode);
      for (const { top } of words.getClientRects()) tops.add(Math.round(top));
    }
    return tops.size;
  });
  expect(lines).toBe(1);
}

test.use({ timezoneId: 'UTC', serviceWorkers: 'block' });

for (const [width, height] of [
  [390, 844],
  [320, 568],
] as const) {
  for (const language of ALL) {
    for (const open of [false, true]) {
      const state = `${width} x ${height}, ${language}${open ? ', with an open session' : ''}`;
      test(`a tenth exercise can be added, and is seen at once: ${state}`, async ({ page }) => {
        const text = texts[language];
        await page.setViewportSize({ width, height });
        await page.clock.install();
        if (open) {
          await coach({ page, text, language }, phase(page, text.relax, 4), { ready: 9 });
          await page.goto('/');
          await expect(page.getByRole('button', { name: text.continue })).toBeVisible();
        } else {
          await phone({ page, text, language }, '/', { ready: 9 });
          await expectOneLine(page.getByRole('button', { name: text.start, exact: true }));
        }

        const plan = page.getByRole('link', { name: text.my_plan, exact: true });
        await expectInSight(plan);
        await expectOneLine(plan);
        await plan.click();
        const add = page.getByRole('link', { name: text.add_exercise });
        await expectInSight(add);
        await expectOneLine(add);
        await add.click();
        const own = page.getByRole('link', { name: text.welcome_own, exact: true });
        await expectInSight(own);
        await expectOneLine(own);
        await own.click();
        await page.getByRole('textbox', { name: text.name, exact: true }).fill('Number ten');
        await page.getByRole('button', { name: text.create, exact: true }).click();
        await expectInSight(page.getByRole('link', { name: 'Number ten' }));
        await expectInSight(plan);
      });
    }
  }
}

test('the very first session shows the safety line, then what to do', async ({ page }) => {
  const text = texts.en;
  const STEP = 300;
  await page.clock.install();
  await coach({ page, text, language: 'en' }, phase(page, text.about_safety), { mine: 1 });
  const how = page.getByText(text.how_example);
  await expect(how).toHaveCount(0);
  let safety = 0;
  let description = 0;
  await run(
    page,
    async () => {
      safety += await page.getByText(text.about_safety).count();
      description += await how.count();
      return (await page.getByText(text.hold, { exact: true }).count()) > 0;
    },
    STEP,
  );
  // Reading takes about 0.4 s a word.
  expect((safety * STEP) / 1000).toBeGreaterThan(4);
  expect((description * STEP) / 1000).toBeGreaterThan(3);
});
