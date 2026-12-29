import { expect, type Locator, type Page } from '@playwright/test';
import { EXERCISES } from '../web/src/library';
import { nameOf } from '../web/src/text/texts';
import { lines, type Phrase, packs } from '../web/src/voice/lines';
import { resize } from './checks';
import { test } from './helpers';
import { coach, exercise, type Language, phase, phone, run, texts } from './phone';

/** Phones with the bars of their browser, folded and held sideways, tablets, low and large windows. */
const SIZES = [
  [280, 653],
  [320, 454],
  [354, 498],
  [320, 568],
  [360, 640],
  [390, 664],
  [390, 844],
  [412, 915],
  [568, 320],
  [640, 290],
  [640, 360],
  [844, 390],
  [900, 560],
  [768, 954],
  [820, 1180],
  [1024, 1366],
  [1024, 768],
  [1000, 500],
  [1280, 595],
  [1366, 625],
  [1366, 768],
  [1920, 1080],
] as const;

test.use({ viewport: { width: 360, height: 640 }, timezoneId: 'UTC', serviceWorkers: 'block' });

// A sound ends when the clock of the test says so, and never in the middle of measuring.
test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    Object.defineProperty(HTMLMediaElement.prototype, 'onended', { set() {} });
  }),
);

type Box = { left: number; right: number; top: number; bottom: number };
type Seen = {
  stage: Box;
  /** The coach on it, a photo, or the first letter of the name. */
  coach: Box;
  name: Box;
  count: Box | null;
  word: Box;
  /** In how many lines the word stands. */
  lines: number;
  buttons: Box[];
  high: number;
};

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
    const linesOf = (what: Element) => {
      const words = document.createRange();
      words.selectNodeContents(what);
      return new Set([...words.getClientRects()].map(({ top }) => Math.round(top))).size;
    };
    const main = document.querySelector('main') as Element;
    const word = main.querySelector('.text-violet, .text-word, .word-long') as Element;
    const count = main.querySelector('.text-count, .count-long');
    return {
      stage: boxOf(main.querySelector('.stage') as Element),
      coach: boxOf(main.querySelector('.stage canvas') as Element),
      name: boxOf(main.querySelector('h1') as Element),
      count: count?.textContent ? lettersOf(count) : null,
      word: lettersOf(word),
      lines: linesOf(word),
      buttons: [...main.querySelectorAll('button')]
        .filter((each) => each.checkVisibility({ visibilityProperty: true }))
        .map(boxOf),
      high: document.documentElement.scrollHeight,
    };
  });

/** From now on it goes on only when the test says so. */
async function holdClock(page: Page): Promise<void> {
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 200);
}

/** The longest kind words that can stand on the screen before a time, and after an exercise. */
const longest = (all: Phrase[], language: Language) =>
  all.reduce((most, { [language]: line }) => (line.length > most.length ? line : most), '');
const BEFORE = [...packs.half, lines.last_one, lines.last_on_side];

const meet = (one: Box, other: Box) =>
  Math.min(one.right, other.right) > Math.max(one.left, other.left) &&
  Math.min(one.bottom, other.bottom) > Math.max(one.top, other.top);

for (const language of ['en', 'ml'] satisfies Language[]) {
  test(`on every screen all is in sight, and nothing lies on the coach: ${language}`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const text = texts[language];
    // One that keeps moving, on both sides: the longest words that there are.
    const both = exercise('ankle-circles');
    await page.clock.install();
    await coach({ page, text, language }, phase(page, text.keep_moving, 9), {
      ready: [both.slug, 'quad-set'],
      numbers: { reps: 10, hold_seconds: 10, rest_seconds: 3, both_sides: true },
      days: [1],
    });
    await expect(page.getByRole('heading', { name: nameOf(both, language) })).toBeVisible();
    await holdClock(page); // while it is measured, the coach does not count on

    const problems: string[] = [];
    const places = new Map<string, Box>();
    const check = async (moment: string) => {
      for (const [width, height] of SIZES) {
        await resize(page, width, height);
        const { stage, coach, name, count, word, lines, buttons, high } = await look(page);
        const where = `${width} x ${height}, ${moment}`;
        if (high > height) problems.push(`${where}: the page is ${high} high`);
        if (lines > 1 && moment !== 'a kind word')
          problems.push(`${where}: the word is broken into ${lines} lines`);
        for (const { left, right, top, bottom } of buttons) {
          const isInside = left >= 0 && top >= 0 && right <= width && bottom <= height;
          const at = `${Math.round(left)} to ${Math.round(right)}, ${Math.round(top)} to ${Math.round(bottom)}`;
          if (!isInside) problems.push(`${where}: a button is outside, ${at}`);
        }
        if (count && meet(count, stage)) problems.push(`${where}: the number is on the coach`);
        if (count && meet(count, word)) problems.push(`${where}: the number is on the word`);
        if (meet(word, stage)) problems.push(`${where}: the word is on the coach`);
        if (meet(word, name)) problems.push(`${where}: the word is on the name`);
        // WebKit gave him the height that the stage would have without its limit, and he was gone.
        const isOff = coach.top < stage.top - 1 || coach.bottom > stage.bottom + 1;
        if (isOff) problems.push(`${where}: the coach is not on his stage`);
        // As wide as a phone, and never only what the words have left.
        const least = width > height ? Math.min(width, 1312) * 0.4 : Math.min(width, 832) * 0.85;
        if (stage.right - stage.left < least) problems.push(`${where}: the coach is too narrow`);
        const low = moment === 'rest' ? 75 : 100;
        if (stage.bottom - stage.top < low) problems.push(`${where}: the coach is too low`);
        if (moment === 'rest') continue; // there the words need room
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
    /** Half of the way first: a whole one takes longer than the tests ever wait. */
    const time = async (rep: number) => {
      const words = page.getByText(text.times_of(rep, 10));
      await run(page, async () => (await words.count()) > 0);
    };
    await time(5);
    await time(10);
    await run(page, phase(page, text.keep_moving, 10));
    await check('the last time');
    await run(page, phase(page, text.other_side, 3));
    await check('other side');
    /** Shows the longest kind words of this moment instead of those that came. */
    const kind = async (words: Locator, all: Phrase[]) => {
      await run(page, async () => !!(await words.count()), 250);
      await words.evaluate(
        (words, longest) => {
          words.textContent = longest;
        },
        longest(all, language),
      );
    };
    await kind(page.locator('main span.text-violet'), BEFORE);
    await check('a kind word');
    await time(10);
    await kind(
      page.getByText(new RegExp(`^(${packs.over.map((each) => each[language]).join('|')})$`)),
      packs.over,
    );
    await check('the end');
    await run(page, phase(page, text.rest, 28));
    await check('rest');
    expect(problems).toEqual([]);
  });
}

test('Malayalam in a pause: the session goes on in it, where it was', async ({ page }) => {
  const { en, ml } = texts;
  await page.clock.install();
  await coach({ page, text: en, language: 'en' }, phase(page, en.hold, 7), {
    ready: ['chin-tuck'],
  });
  await page.getByRole('button', { name: en.pause }).click();
  await page.locator('main').getByRole('button', { name: 'മലയാളം' }).click();
  await expect(page.getByRole('heading', { name: ml.paused })).toBeVisible();
  await page.clock.runFor(20_000); // nothing goes on
  await page.getByRole('button', { name: ml.continue }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    nameOf(exercise('chin-tuck'), 'ml'),
  );
  await run(page, phase(page, ml.hold, 8), 250);
  await run(page, phase(page, ml.relax, 4), 250);
  await expect(page).toHaveURL('/go');
});

/** Upright: there Home and the session have the large button at the same place. */
const isUpright = ([width, height]: readonly [number, number]) =>
  height > width && !(width >= 992 && height >= 480);

for (const language of ['en', 'ml'] satisfies Language[]) {
  test(`Start, Pause and Continue are at the same place, and nothing scrolls: ${language}`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const text = texts[language];
    const problems: string[] = [];
    const places = new Map<string, number[]>();
    const check = async (moment: string, large: string) => {
      for (const size of SIZES) {
        const [width, height] = size;
        await resize(page, width, height);
        const where = `${width} x ${height}, ${moment}`;
        const { boxes, high, stage } = await page.evaluate(() => {
          const boxOf = (what: Element) => what.getBoundingClientRect().toJSON() as DOMRect;
          const main = document.querySelector('main') as Element;
          const all = [...main.querySelectorAll('button, a')].filter(
            (each) => each.checkVisibility({ visibilityProperty: true }) && !each.closest('li'),
          );
          return {
            boxes: all.map((each) => ({ name: each.textContent ?? '', ...boxOf(each) })),
            high: document.documentElement.scrollHeight,
            stage: boxOf(main.querySelector('.stage') as Element),
          };
        });
        if (high > height) problems.push(`${where}: the page is ${high} high`);
        for (const { name, left, right, top, bottom } of boxes) {
          const isInside = left >= 0 && top >= 0 && right <= width + 0.5 && bottom <= height + 0.5;
          if (!isInside) problems.push(`${where}: "${name}" is outside`);
          if (
            bottom > stage.top + 1 &&
            top < stage.bottom - 1 &&
            right > stage.left &&
            left < stage.right
          )
            problems.push(`${where}: "${name}" is on the coach`);
        }
        if (stage.height < 70) problems.push(`${where}: the coach is only ${stage.height} high`);
        const box = boxes.find(({ name }) => name === large);
        if (!box) throw new Error(`${where}: no "${large}"`);
        const now = [box.left + box.width / 2, box.top];
        const before = places.get(`${size}`) ?? now;
        places.set(`${size}`, before);
        const by = Math.max(...now.map((each, index) => Math.abs(each - (before[index] ?? 0))));
        if (isUpright(size) && by > 0.6) problems.push(`${where}: the large button moves by ${by}`);
      }
      await resize(page, 360, 640);
    };

    await page.clock.install();
    // The longest names, on both sides, with the flame and the greeting: the most that there is.
    const longest = EXERCISES.toSorted(
      (one, other) => nameOf(other, language).length - nameOf(one, language).length,
    );
    await phone({ page, text, language }, '/', {
      ready: longest.slice(0, 8).map(({ slug }) => slug),
      numbers: { both_sides: true },
      days: [1, 2, 3],
      me: { name: 'Wilhelmina' },
    });
    await check('before Start', text.start);
    await page.getByRole('button', { name: text.start, exact: true }).click();
    await run(page, async () => (await page.getByText(text.side_of(1)).count()) > 0);
    await holdClock(page);
    await check('running', text.pause);
    await page.getByRole('button', { name: text.pause, exact: true }).click();
    await expect(page.getByRole('heading', { name: text.paused })).toBeVisible();
    await check('in a pause', text.continue);
    expect(problems).toEqual([]);
  });
}

for (const language of ['en', 'ml'] satisfies Language[]) {
  test(`every ready-made name fits on every screen, also with "Next": ${language}`, async ({
    page,
  }) => {
    const text = texts[language];
    await page.clock.install();
    await coach({ page, text, language }, phase(page, text.rest, 28), {
      ready: ['quad-set', 'heel-drop'],
      numbers: { reps: 1, both_sides: false },
      days: [1],
    });
    await holdClock(page);
    const names = EXERCISES.map((each) => text.next_workout(nameOf(each, language)));
    const problems: string[] = [];
    for (const [width, height] of SIZES) {
      await resize(page, width, height);
      const found = await page.evaluate((names) => {
        const title = document.querySelector('h1') as HTMLElement;
        const node = title.firstChild as Text;
        const old = node.data;
        const wrong = names.filter((name) => {
          node.data = name;
          const word = document.querySelector('main .text-word') as Element;
          const ends = [...document.querySelectorAll('main button')].map(
            (each) => each.getBoundingClientRect().bottom,
          );
          const line = Number.parseFloat(getComputedStyle(title).lineHeight);
          const isCut = title.scrollHeight > title.clientHeight + line / 2;
          const isOver = title.getBoundingClientRect().bottom > word.getBoundingClientRect().top;
          const stage = (document.querySelector('.stage') as Element).getBoundingClientRect();
          const isLow = stage.height < 70;
          return isCut || isOver || isLow || Math.max(...ends) > innerHeight + 0.5;
        });
        node.data = old;
        return wrong;
      }, names);
      problems.push(...found.map((name) => `${width} x ${height}: ${name}`));
    }
    expect(problems).toEqual([]);
  });
}
