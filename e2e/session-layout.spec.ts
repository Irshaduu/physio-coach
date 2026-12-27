import { expect, type Page } from '@playwright/test';
import { nameOf } from '../web/src/text/texts';
import { resize } from './checks';
import { test } from './helpers';
import { coach, exercise, type Language, phase, run, texts } from './phone';

/** Real phones with the bars of their browser, phones held sideways, tablets and computers. */
const SIZES = [
  [320, 454],
  [354, 498],
  [320, 568],
  [360, 640],
  [390, 664],
  [390, 844],
  [412, 915],
  [568, 320],
  [640, 360],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1366, 768],
  [1920, 1080],
] as const;

test.use({ viewport: { width: 360, height: 640 }, timezoneId: 'UTC', serviceWorkers: 'block' });

type Box = { left: number; right: number; top: number; bottom: number };
type Seen = { stage: Box; count: Box | null; word: Box; buttons: Box[]; high: number };

/** Where everything is now. Of the word and the number only what is painted counts, not their line. */
const look = (page: Page) =>
  page.evaluate((): Seen => {
    const boxOf = (what: Element | Range): Box => {
      const { left, right, top, bottom } = what.getBoundingClientRect();
      return { left, right, top, bottom };
    };
    const paper = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
    const lettersOf = (what: Element): Box => {
      const words = document.createRange();
      words.selectNodeContents(what);
      const box = boxOf(words);
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(what);
      paper.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      const of = paper.measureText(what.textContent ?? '');
      return {
        ...box,
        top: box.top + of.fontBoundingBoxAscent - of.actualBoundingBoxAscent,
        bottom: box.bottom - of.fontBoundingBoxDescent + of.actualBoundingBoxDescent,
      };
    };
    const main = document.querySelector('main') as Element;
    const count = main.querySelector('.text-count');
    return {
      stage: boxOf(main.querySelector('.stage') as Element),
      count: count?.textContent ? lettersOf(count) : null,
      word: lettersOf(main.querySelector('.text-word, .word-long') as Element),
      buttons: [...main.querySelectorAll('button')]
        .filter((each) => each.checkVisibility({ visibilityProperty: true }))
        .map(boxOf),
      high: document.documentElement.scrollHeight,
    };
  });

const meet = (one: Box, other: Box) =>
  Math.min(one.right, other.right) > Math.max(one.left, other.left) &&
  Math.min(one.bottom, other.bottom) > Math.max(one.top, other.top);

for (const language of ['en', 'ml'] satisfies Language[]) {
  test(`on every screen all is in sight, and nothing lies on the coach: ${language}`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const text = texts[language];
    // One that keeps moving, on both sides: the longest words that there are.
    const both = exercise('ankle-circles');
    await page.clock.install();
    await coach({ page, text, language }, phase(page, text.keep_moving, 9), {
      ready: [both.slug, 'quad-set'],
      numbers: { reps: 10, hold_seconds: 10, both_sides: true },
      days: [1],
    });
    await expect(page.getByRole('heading', { name: nameOf(both, language) })).toBeVisible();

    const problems: string[] = [];
    const places = new Map<string, Box>();
    const check = async (moment: string) => {
      for (const [width, height] of SIZES) {
        await resize(page, width, height);
        const { stage, count, word, buttons, high } = await look(page);
        const where = `${width} x ${height}, ${moment}`;
        if (high > height) problems.push(`${where}: the page is ${high} high`);
        for (const { left, right, top, bottom } of buttons) {
          const isInside = left >= 0 && top >= 0 && right <= width && bottom <= height;
          if (!isInside) problems.push(`${where}: a button is outside`);
        }
        if (count && meet(count, stage)) problems.push(`${where}: the number is on the coach`);
        if (count && meet(count, word)) problems.push(`${where}: the number is on the word`);
        // As wide as a phone, and never only what the words have left.
        const least = Math.min(width, 576) * (width > height ? 0.4 : 0.85);
        if (stage.right - stage.left < least) problems.push(`${where}: the coach is too narrow`);
        if (stage.bottom - stage.top < 100) problems.push(`${where}: the coach is too low`);
        // While it counts, everything stays where it is.
        const before = places.get(`${width} x ${height}`) ?? stage;
        places.set(`${width} x ${height}`, before);
        for (const side of ['left', 'right', 'top', 'bottom'] as const) {
          const by = Math.round(stage[side] - before[side]);
          if (by) problems.push(`${where}: the coach jumps, ${side} by ${by}`);
        }
      }
      await resize(page, 360, 640);
    };

    await check('9 s');
    await run(page, phase(page, text.keep_moving, 10), 250);
    await check('10 s');
    await run(page, phase(page, text.relax, 3), 250);
    await check('relax');
    await run(page, phase(page, text.get_ready), 250);
    await check('get ready');
    expect(problems).toEqual([]);
  });
}

test('Malayalam in the middle of a session: it waits, changes, and goes on where it was', async ({
  page,
}) => {
  const { en, ml } = texts;
  await page.clock.install();
  await coach({ page, text: en, language: 'en' }, phase(page, en.hold, 7), {
    ready: ['chin-tuck'],
  });
  await page.getByRole('button', { name: en.settings }).click();
  await page.getByRole('dialog').getByText('മലയാളം').click();
  await expect(page.getByRole('dialog', { name: ml.settings })).toBeVisible();
  await page.clock.runFor(20_000); // nothing goes on behind it
  await expect(page.getByText('7', { exact: true })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: ml.continue }).click();
  await expect(page.getByText(ml.hold, { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    nameOf(exercise('chin-tuck'), 'ml'),
  );
  await run(page, phase(page, ml.hold, 8), 250);
  await run(page, phase(page, ml.relax, 4), 250);
  await expect(page).toHaveURL('/go');
});
