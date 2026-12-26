import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Language } from './phone';
import { openState, STATES } from './states';

const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const PARTS = 3; // side by side

const screenOf = (name: string) => name.split(' ')[0];
/** The first state of each screen. In Malayalam only the words differ, and all states take long. */
const ONE_EACH = STATES.filter(
  (state) => state === STATES.find((each) => screenOf(each.name) === screenOf(state.name)),
);
const GROUPS: { name: string; language: Language; states: typeof STATES }[] = [
  ...Array.from({ length: PARTS }, (_, part) => ({
    name: `English, part ${part + 1}`,
    language: 'en' as const,
    states: STATES.filter((_, index) => index % PARTS === part),
  })),
  { name: 'Malayalam', language: 'ml', states: ONE_EACH },
];

test.use({ timezoneId: 'UTC', serviceWorkers: 'block' });

/** On a small phone, with an empty database: the server is not asked. */
for (const { name, language, states } of GROUPS) {
  test(`every state can be read and pressed: ${name}`, async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    const problems: string[] = [];
    for (const state of states) {
      const viewport = { width: 360, height: 640 };
      const context = await browser.newContext({ baseURL, viewport });
      const page = await context.newPage();
      page.on('console', (message) => {
        const text = message.text();
        if (text.includes('Content Security Policy')) problems.push(`${state.name}: ${text}`);
      });
      await openState(page, language, state);
      const axe = new AxeBuilder({ page }).withTags(RULES).disableRules('target-size');
      const { violations } = await axe.analyze();
      problems.push(...violations.map((each) => `${state.name}: ${each.id}`));
      const small = await page.evaluate(tooSmallOrOutside);
      problems.push(...small.map((each) => `${state.name}: ${each}`));
      await context.close();
    }
    expect(problems).toEqual([]);
  });
}

/**
 * Runs in the page. Everything to press is at least 48 px, and nothing sticks out at the side. Axe
 * asks for 24 px, and counts what is scrolled behind the tabs.
 */
function tooSmallOrOutside(): string[] {
  const found: string[] = [];
  const page = document.documentElement;
  if (page.scrollWidth > page.clientWidth) found.push('scrolls sideways');
  for (const each of document.querySelectorAll('button, a, input, select, textarea, summary')) {
    const hidden = each.matches('.sr-only, [type=checkbox]');
    const area = (hidden && each.closest('label')) || each; // the label is what people press
    const { width, height, left, right } = area.getBoundingClientRect();
    if (!width) continue;
    const name = each.getAttribute('aria-label') ?? area.textContent;
    if (width < 47.5 || height < 47.5) found.push(`${name} is only ${width} x ${height}`);
    if (left < 0 || right > page.clientWidth) found.push(`${name} is partly outside`);
  }
  return found;
}
