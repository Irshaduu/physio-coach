import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { largeText, lightLook, resize, whatIsWrong } from './checks';
import { type Language, NAMES, type State, texts } from './phone';
import { openState, STATES } from './states';

const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const PARTS = 3; // side by side

const GROUPS = (['en', 'ml'] satisfies Language[]).flatMap((language) =>
  Array.from({ length: PARTS }, (_, part) => ({
    name: `${language}, part ${part + 1}`,
    language,
    states: STATES.filter((_, index) => index % PARTS === part),
  })),
);

test.use({ timezoneId: 'UTC', serviceWorkers: 'block' });

/**
 * In a phone's own browser, with an empty database: the server is not asked. Each state is looked
 * at on phones of three sizes, held sideways, on a computer, in both looks, and with large text.
 */
for (const { name, language, states } of GROUPS) {
  test(`every state can be read and pressed: ${name}`, async ({ browser, baseURL }) => {
    test.setTimeout(150_000);
    const problems: string[] = [];
    for (const state of states) {
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 360, height: 640 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
      });
      const page = await context.newPage();
      page.on('console', (message) => {
        const text = message.text();
        if (text.includes('Content Security Policy')) problems.push(`${state.name}: ${text}`);
      });
      await openState(page, language, state);
      const found = await problemsOf(page, language, state);
      problems.push(...found.map((each) => `${state.name}, ${each}`));
      await context.close();
    }
    expect(problems).toEqual([]);
  });
}

async function problemsOf(page: Page, language: Language, state: State): Promise<string[]> {
  const found: string[] = [];
  const main = (state.main ?? []).map((word) => texts[language][word]);
  const short = [...NAMES[language], texts[language].deleted('').slice(0, -1)];
  const isSession = state.name.startsWith('session');
  const isForm = /^save\b/.test(state.name); // with a password: longer than the smallest phone
  const look = async (width: number, height: number) => {
    await resize(page, width, height);
    // Held sideways a phone shows only the buttons of a session at once.
    const atOnce = isSession || height > (isForm ? 600 : 400);
    const words = { short, main: atOnce ? main : [] };
    let wrong = await page.evaluate(whatIsWrong, words);
    for (let again = 0; wrong.length && again < 10; again++) {
      await page.waitForTimeout(50); // the chart measures its place, and only then it fits
      wrong = await page.evaluate(whatIsWrong, words);
    }
    found.push(...wrong.map((each) => `${width} x ${height}: ${each}`));
  };
  const axe = async (where: string, rules?: string) => {
    const run = new AxeBuilder({ page }).disableRules('target-size'); // whatIsWrong is stricter
    const { violations } = await (rules ? run.withRules(rules) : run.withTags(RULES)).analyze();
    for (const { id, nodes } of violations) {
      found.push(...nodes.map(({ html, any }) => `${where}: ${id} ${html} ${any[0]?.message}`));
    }
  };

  // Names and colours are the same in every browser, and colours in both languages.
  const isChromium = page.context().browser()?.browserType().name() === 'chromium';
  const looksAtColours = isChromium && language === 'en';
  await look(360, 640);
  if (isChromium) await axe('dark');
  await look(320, 568);
  await look(640, 360);
  await look(1366, 768);
  if (looksAtColours) await axe('dark, computer', 'color-contrast');
  await lightLook(page);
  if (looksAtColours) await axe('light, computer', 'color-contrast');
  await look(390, 844);
  if (!isChromium) return found;
  await axe('light', 'color-contrast');
  await largeText(page); // Playwright can do that only in Chromium
  const wrong = await page.evaluate(whatIsWrong, { short, main: [] });
  found.push(...wrong.map((each) => `large text: ${each}`));
  return found;
}
