import { expect, type Page } from '@playwright/test';
import { BODY_PARTS, EXERCISES, type Exercise } from '../web/src/library';
import { aboutOf, nameOf } from '../web/src/text/texts';
import { firstLetter } from '../web/src/ui/first-letter';
import { holdClock, largeText, resize, SIZES, settled, whatIsWrong } from './checks';
import { create, newName, openApp, test } from './helpers';
import { ALL, coach, type Language, NAMES, phase, phone, run, texts } from './phone';
import { openState, STATES } from './states';

const { ml } = texts;

test.use({ viewport: { width: 360, height: 640 }, timezoneId: 'UTC', serviceWorkers: 'block' });

async function open(page: Page, name: string, language: Language = 'en') {
  const state = STATES.find((each) => each.name === name);
  if (!state) throw new Error(`No state "${name}"`);
  await openState(page, language, state);
}

test('a question that is closed without an answer: the session waits, the focus is back', async ({
  page,
}) => {
  await open(page, 'session hold');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  const stop = page.getByRole('button', { name: 'Stop', exact: true });
  await stop.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(stop).toBeFocused();
});

const BY_KEYBOARD = [
  ...['pause', 'plan', 'exercises of the knee', 'exercise', 'own, new', 'me', 'ask'],
  'jessie',
];
for (const name of BY_KEYBOARD) {
  test(`with the keyboard it can be seen where one is, and nothing hides it: ${name}`, async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'WebKit keeps no distance when the focus moves. Only a keyboard at an iPhone meets this',
    );
    await open(page, name);
    const hidden: string[] = [];
    const unseen: string[] = [];
    let steps = 0;
    for (; steps < 100; steps++) {
      await page.keyboard.press('Tab');
      const behind = await page.evaluate(() => {
        const now = document.activeElement;
        if (!now || now === document.body) return 'the end';
        const { left, right, top, height } = now.getBoundingClientRect();
        // In a row that scrolls sideways only a part may be in sight.
        const middle = (Math.max(0, left) + Math.min(innerWidth, right)) / 2;
        const there = document.elementFromPoint(middle, top + height / 2);
        return now.contains(there) || there?.contains(now) ? '' : now.textContent;
      });
      if (behind === 'the end') break;
      if (behind) hidden.push(behind);
      const [name, line] = await page.evaluate(() => {
        const now = document.activeElement as Element;
        const shown = now.matches('.sr-only') ? (now.closest('label') as Element) : now;
        const { outlineStyle, outlineWidth } = getComputedStyle(shown);
        return [shown.textContent || shown.id, `${outlineStyle} ${outlineWidth}`] as const;
      });
      if (line !== 'solid 3px') unseen.push(`${name}: ${line}`);
    }
    expect(hidden).toEqual([]);
    expect(unseen).toEqual([]);
    expect(steps).toBeGreaterThan(5);
    expect(steps).toBeLessThan(100);
  });
}

test('the first letter of a Malayalam name is all on its stage, however low that is', async ({
  page,
}) => {
  await open(page, 'session explains', 'ml');
  const letter = page.getByText(firstLetter(NAMES.ml[0] as string), { exact: true });
  for (const [width, height] of [
    [320, 454],
    [320, 568],
    [360, 640],
    [640, 360],
  ] as const) {
    await resize(page, width, height);
    const air = await letter.evaluate((element) => {
      const paper = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(element);
      paper.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      const ink = paper.measureText(element.textContent ?? '');
      const words = document.createRange();
      words.selectNodeContents(element);
      const box = words.getBoundingClientRect();
      const stage = (element.closest('.stage') as Element).getBoundingClientRect();
      const top = box.top + ink.fontBoundingBoxAscent - ink.actualBoundingBoxAscent;
      const bottom = box.bottom - ink.fontBoundingBoxDescent + ink.actualBoundingBoxDescent;
      return Math.min(
        ...[box.left - stage.left, stage.right - box.right],
        ...[top - stage.top, stage.bottom - bottom],
      );
    });
    expect(air, `${width} x ${height}`).toBeGreaterThan(4);
  }
});

for (const language of ALL) {
  test(`the example for how to do it can be read to its end: ${language}`, async ({ page }) => {
    await open(page, 'own, new', language);
    for (const width of [320, 360, 390]) {
      await resize(page, width, 640);
      const field = page.getByRole('textbox', { name: texts[language].how });
      const cut = await field.evaluate((each) => each.scrollHeight - each.clientHeight);
      expect(cut, `${width} wide`).toBe(0);
    }
  });
}

for (const language of ALL) {
  test(`every exercise has its whole name on its card, on every phone: ${language}`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await phone({ page, language, text: texts[language] }, '/exercises');
    const problems: string[] = [];
    for (const part of BODY_PARTS) {
      await page.goto(`/exercises?part=${part.id}`);
      await expect(
        page.getByRole('heading', { name: nameOf(part, language) }).first(),
      ).toBeVisible();
      for (const width of [320, 354, 360, 375]) {
        await resize(page, width, 640);
        const wrong = await page.evaluate(whatIsWrong, { short: [], main: [] });
        problems.push(...wrong.map((each) => `${part.id}, ${width} wide: ${each}`));
      }
    }
    expect(problems).toEqual([]);
  });
}

/** The one with the longest text of this kind. */
const longest = (text: (exercise: Exercise) => string) =>
  EXERCISES.reduce((most, each) => (text(each).length > text(most).length ? each : most));

for (const language of ALL) {
  test(`every warning is in sight at once, before the exercise and in the rest: ${language}`, async ({
    page,
  }) => {
    const text = texts[language];
    const wordsOf = (each: Exercise) => aboutOf(each, language).description;
    const warningOf = (each: Exercise) => aboutOf(each, language).careful;
    const [first, second] = [longest(wordsOf), longest(warningOf)];
    await page.clock.install();
    const words = page.getByText(wordsOf(first), { exact: true });
    await coach({ page, text, language }, async () => (await words.count()) > 0, {
      ready: [first.slug, second.slug],
      numbers: { reps: 1, both_sides: false },
      days: [1],
    });
    await expect(page.getByText(warningOf(first), { exact: true })).toBeInViewport({ ratio: 0.98 });
    await expect(words).toBeInViewport({ ratio: 0.8 }); // the coach says them, too

    const next = page.getByRole('heading', {
      name: text.next_workout(nameOf(second, language)),
    });
    const warning = page.getByText(warningOf(second), { exact: true });
    await run(page, phase(page, text.rest));
    await settled(page);
    await expect(next).toBeInViewport({ ratio: 0.98 });
    await expect(warning).toBeInViewport({ ratio: 0.98 });
    await run(page, async () => (await next.count()) === 0);
    await settled(page);
    await expect(warning).toBeInViewport({ ratio: 0.98 });
  });
}

type Explained = { slug: string; name: string; careful: string; description: string };

/**
 * Runs in the page while the coach explains the first of them. Puts the words of one after the other
 * on the screen, and names those whose warning goes on where the words fade away.
 */
function cutWarnings(all: Explained[]): string[] {
  const words = document.querySelector('main .fades') as Element;
  const textOf = (within: Element, what?: string) => {
    const texts = document.createTreeWalker(within, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      if (texts.currentNode.nodeValue === what) return texts.currentNode;
    }
    throw new Error(`"${what}" is not there`);
  };
  const [first] = all;
  const name = textOf(document.querySelector('main h1') as Element, first?.name);
  const careful = textOf(words, first?.careful);
  const description = textOf(words, first?.description);
  const show = (each?: Explained) => {
    name.nodeValue = each?.name ?? '';
    careful.nodeValue = each?.careful ?? '';
    description.nodeValue = each?.description ?? '';
  };
  const cut = all.flatMap((each) => {
    show(each);
    const warning = document.createRange();
    warning.selectNodeContents(careful);
    const end = words.getBoundingClientRect().bottom;
    const air = Number.parseFloat(getComputedStyle(words).paddingBottom);
    const by = Math.round(warning.getBoundingClientRect().bottom - (end - air));
    return by > 2 ? [`${each.slug}, by ${by}`] : []; // so much is blank below the letters of a line
  });
  show(first);
  return cut;
}

for (const language of ALL) {
  test(`the warning of every exercise can be read before its first hold: ${language}`, async ({
    page,
  }) => {
    const all = EXERCISES.map((each) => ({
      ...aboutOf(each, language),
      name: nameOf(each, language),
      slug: each.slug,
    }));
    const words = page.getByText(all[0]?.description ?? '', { exact: true });
    await page.clock.install();
    await coach({ page, text: texts[language], language }, async () => (await words.count()) > 0, {
      ready: EXERCISES.slice(0, 1).map(({ slug }) => slug),
      days: [1],
    });
    await holdClock(page);
    const problems: string[] = [];
    for (const [width, height] of SIZES) {
      await resize(page, width, height);
      const cut = await page.evaluate(cutWarnings, all);
      problems.push(...cut.map((slug) => `${language}, ${width} x ${height}: ${slug}`));
    }
    expect(problems).toEqual([]);
  });
}

test('a taken off exercise with a long name: the message still says what happened', async ({
  page,
}) => {
  await open(page, 'plan undo');
  const before = texts.en.deleted('').slice(0, -2); // the words before the name
  const below = await page
    .getByRole('status')
    .locator('span')
    .evaluate((message, before) => {
      const text = message.firstChild as Text;
      if (!text.data.startsWith(before)) throw new Error(`It says "${text.data}"`);
      const words = document.createRange();
      words.setStart(text, 0);
      words.setEnd(text, before.length);
      return words.getBoundingClientRect().bottom - message.getBoundingClientRect().bottom;
    }, before);
  expect(below).toBeLessThanOrEqual(1);
});

test('a password of only numbers: the message says that this is the reason', async ({ page }) => {
  await openApp(page);
  await create(page, 'Wrist curl');
  await page.goto('/save');
  await page.getByLabel('Username').fill(newName());
  await page.getByLabel('Password', { exact: true }).fill('9847362510');
  await page.getByRole('button', { name: 'Make an account' }).click();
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
  await open(page, 'session hold', 'ml');
  await largeText(page);
  const pause = await page.getByRole('button', { name: ml.pause }).boundingBox();
  for (const words of [ml.hold, ml.times_of(1, 4)]) {
    const box = await page.getByText(words, { exact: true }).boundingBox();
    if (!box || !pause) throw new Error('Not on the screen');
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(pause.y);
  }
});
