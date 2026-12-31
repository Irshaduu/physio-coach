import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { LANGUAGES } from '../web/src/text/languages';
import { largeText, lightLook, resize, unmarkedEnglish, whatIsWrong } from './checks';
import { test } from './helpers';
import { ACCOUNT, ALL, type Language, ME, NAMES, type State, texts, wordOf } from './phone';
import { openState, STATES } from './states';

const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const TYPED = [ME.name, ACCOUNT.username];
const PARTS = 6; // side by side, and short enough for a slow day at GitHub

const GROUPS = ALL.flatMap((language) =>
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
  const main = (state.main ?? []).map((word) => wordOf(texts[language], word));
  const { deleted, taken_out, delete_title } = texts[language];
  const short = [...NAMES[language], ...[deleted(''), taken_out('')].map((it) => it.slice(0, -1))];
  short.push(delete_title(NAMES[language][1] as string));
  const isSession = state.name.startsWith('session');
  // With a password, or with what is wrong about it: longer than the smallest phone.
  const isForm = /^(save|sign in wrong)\b/.test(state.name);
  const look = async (width: number, height: number) => {
    await resize(page, width, height);
    // Held sideways a phone shows only the buttons of a session at once.
    const atOnce = isSession || height > (isForm ? 600 : 400);
    const words = { short, main: atOnce ? main : [] };
    let wrong = await page.evaluate(whatIsWrong, words);
    // The chart measures its new place, and then writes "Today". A slow computer needs a moment.
    for (let tries = 0; wrong.length && tries < 10; tries++) {
      await page.waitForTimeout(200);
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

  // Names and colours are the same in every browser, and colours in every language.
  const isChromium = page.context().browser()?.browserType().name() === 'chromium';
  const looksAtColours = isChromium && language === 'en';
  const hasOwnLetters = /(?!\p{Script=Latin})\p{L}/u.test(LANGUAGES[language].name);
  if (hasOwnLetters) found.push(...(await page.evaluate(unmarkedEnglish, TYPED)));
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
  const wrong = await page.evaluate(whatIsWrong, { short, main: [], large: true });
  found.push(...wrong.map((each) => `large text: ${each}`));
  return found;
}
