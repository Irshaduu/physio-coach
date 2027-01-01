import { expect } from '@playwright/test';
import { EXERCISES, SETS } from '../web/src/library';
import { WITH_GOOGLE } from '../web/src/text/names';
import { nameOf } from '../web/src/text/texts';
import { holdClock, resize, SIZES, whatIsWrong } from './checks';
import { test } from './helpers';
import { ALL, coach, exercise, NAMES, phase, phone, run, type State, texts } from './phone';
import { openState, STATES } from './states';

test.use({ viewport: { width: 360, height: 640 }, timezoneId: 'UTC', serviceWorkers: 'block' });

for (const language of ALL) {
  test(`the first page shows everything at once, on every screen: ${language}`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const text = texts[language];
    await page.clock.install();
    await phone({ page, text, language }, '/', { isNew: true });
    const main = [WITH_GOOGLE, text.no_account, text.title_sign_in, text.privacy];
    const problems: string[] = [];
    for (const [width, height] of SIZES) {
      await resize(page, width, height);
      const wrong = await page.evaluate(whatIsWrong, { short: [], main });
      const { high, coach } = await page.evaluate(() => ({
        high: document.documentElement.scrollHeight,
        // First Jessie, who greets, and after some seconds the coach.
        coach: document.querySelector('main .stage :is(img, canvas)')?.clientHeight ?? 0,
      }));
      if (high > height) wrong.push(`the page is ${high} high`);
      if (coach < 60) wrong.push(`the coach is only ${coach} high`);
      problems.push(...wrong.map((each) => `${width} x ${height}: ${each}`));
    }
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
  await page.locator('main').getByRole('button', { name: 'Language: English' }).click();
  await page.getByRole('button', { name: 'മലയാളം' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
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

for (const language of ALL) {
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
        const wrong = await page.evaluate(whatIsWrong, { short: [], main: [large] });
        problems.push(...wrong.map((each) => `${where}: ${each}`));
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
    // Every phone draws the letters a little wider or narrower than this one.
    await page.evaluate(() => {
      document.body.style.letterSpacing = '0.25px';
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

for (const language of ALL) {
  test(`on a laptop a whole ready set is in sight, before Start and in a pause: ${language}`, async ({
    page,
  }) => {
    const text = texts[language];
    const [set] = SETS.filter(({ body_part }) => body_part === 'neck');
    const hidden = async (height = 720) => {
      await resize(page, 1280, height);
      return page.locator('main ol').evaluate((list) => list.scrollHeight - list.clientHeight);
    };
    await page.clock.install();
    await phone({ page, text, language }, '/', { ready: set?.workouts, days: [1, 2, 3] });
    await expect(page.locator('main ol li')).toHaveCount(5);
    expect(await hidden()).toBe(0);
    expect(await hidden(583)).toBe(0); // what Chrome leaves of a small laptop
    await page.getByRole('button', { name: text.start, exact: true }).click();
    await run(page, phase(page, text.relax, 3));
    await page.getByRole('button', { name: text.pause, exact: true }).click();
    await expect(page.getByRole('heading', { name: text.paused })).toBeVisible();
    expect(await hidden()).toBe(0);
  });
}

/** The message is there for six seconds only, so nobody may have to look for it. */
for (const name of ['home undo', 'home empty undo', 'plan undo', 'exercise undo']) {
  for (const language of ALL) {
    test(`Undo is in sight on every screen: ${name}, ${language}`, async ({ page }) => {
      const { undo } = texts[language];
      await openState(page, language, STATES.find((each) => each.name === name) as State);
      await holdClock(page);
      const problems: string[] = [];
      for (const [width, height] of SIZES) {
        await resize(page, width, height);
        const wrong = await page.evaluate(whatIsWrong, { short: NAMES[language], main: [undo] });
        const isHidden = wrong.includes(`"${undo}" is not in sight`);
        if (isHidden) problems.push(`${width} x ${height}`);
      }
      expect(problems).toEqual([]);
    });
  }
}
