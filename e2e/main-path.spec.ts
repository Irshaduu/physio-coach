import { expect } from '@playwright/test';
import {
  allSent,
  create,
  createShort,
  expectFirstPage,
  expectPictures,
  internet,
  newName,
  onServer,
  openApp,
  PASSWORD,
  photo,
  runUntil,
  test,
} from './helpers';
import { exercise, phase, run, texts } from './phone';

test('somebody new: four taps to Start, a ready set, both sides, All done', async ({ page }) => {
  test.slow(); // a whole session with five exercises, second by second
  await openApp(page);
  await page.getByRole('button', { name: 'Start without an account' }).click();
  await page.getByRole('button', { name: 'Balance and breathing' }).click();
  /** Every title from now on, also one that is there for a moment only. */
  const titles = await page.evaluateHandle(() => {
    const seen = new Set<string>();
    new MutationObserver(() => {
      for (const { textContent } of document.querySelectorAll('h1')) seen.add(textContent);
    }).observe(document, { childList: true, subtree: true });
    return seen;
  });
  await page.getByRole('button', { name: 'Take these 5' }).click();
  await expect(page).toHaveURL('/');
  const start = page.getByRole('button', { name: 'Start' });
  await expect(start).toBeVisible();
  expect(await titles.evaluate((seen) => [...seen].join())).not.toContain('Choose your first');
  await page.clock.runFor(1000); // Start may lie where the last tap was
  const plan = ['sit-to-stand', 'heel-raise', 'march-on-the-spot', 'tandem-stand'].map(exercise);
  const last = exercise('stand-on-one-leg'); // these last two: one side, then the other
  await expect(page.locator('ol li').getByRole('strong')).toHaveText(
    [...plan, last].map(({ name }) => name),
  );

  await start.click();
  await expect(page.getByRole('heading', { name: plan[0]?.name })).toBeVisible();
  for (const { name } of [...plan.slice(1), last]) {
    await runUntil(page, `Next: ${name}`, 2000);
    await expect(page.getByText('Rest', { exact: true })).toBeVisible();
  }
  await runUntil(page, '3 of 3, first side');
  await runUntil(page, 'Other side');
  await runUntil(page, '1 of 3, second side');
  await runUntil(page, '/done', 2000);
  await expect(page.getByRole('heading', { name: 'All done. Well done!' })).toBeVisible();
  await expect(page.getByText('You did 100% of your plan.')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('1 of 1 session today')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();

  const times = [...plan, last].map(({ suggested: { reps, both_sides } }) =>
    both_sides ? 2 * reps : reps,
  );
  const done = times.reduce((all, each) => all + each, 0);
  await page.getByRole('link', { name: 'Progress' }).click();
  await expect(page.getByText(`${done} of ${done} times`)).toBeVisible();
  await allSent(page);
  const saved = await onServer(page);
  expect(saved.me.is_guest).toBe(true);
  expect(saved.list).toMatchObject(
    [...plan, last].map(({ id, suggested }) => ({ workout_id: id, ...suggested })),
  );
  expect(saved.sessions).toMatchObject([{ status: 'finished', done, target: done }]);
});

test('two own exercises: create, start, finish, see the score', async ({ page }) => {
  await openApp(page);
  await create(page, 'Wrist curl', await photo(page));
  await create(page, 'Finger stretch');
  await page.goto('/'); // closed and opened again
  await expect(page.locator('main img')).toHaveCount(2); // the photo: large, and in the plan
  await expectPictures(page);

  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { name: 'Wrist curl' })).toBeVisible();
  await runUntil(page, '/done');
  await expect(page.getByText('You did 100% of your plan.')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('1 of 1 session today')).toBeVisible();

  await allSent(page);
  const saved = await onServer(page);
  expect(saved.me.is_guest).toBe(true);
  expect(saved.workouts.map((each) => [each.name, !!each.photo_url]).sort()).toEqual([
    ['Finger stretch', false],
    ['Wrist curl', true],
  ]);
  expect(saved.sessions).toMatchObject([{ done: 4, target: 4 }]);
});

test('the same in Malayalam', async ({ browser, baseURL }) => {
  const text = texts.ml;
  const context = await browser.newContext({ baseURL, locale: 'ml-IN' });
  const page = await context.newPage();
  await openApp(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ml');
  await page.getByRole('button', { name: text.no_account }).click();
  await page.getByRole('link', { name: text.welcome_own, exact: true }).click();
  const name = text.name_example;
  await createShort(page, name, { language: 'ml', picture: await photo(page) });
  await page.getByRole('button', { name: text.start }).click();
  await runUntil(page, '/done');
  await page.getByRole('button', { name: text.done, exact: true }).click();
  await page.getByRole('link', { name: text.tab_progress }).click();
  await expect(page.getByText('100%').first()).toBeVisible();
  await allSent(page);
  const saved = await onServer(page);
  expect(saved.workouts).toMatchObject([{ name, photo_url: expect.any(String) }]);
  expect(saved.sessions).toMatchObject([{ done: 2, target: 2 }]);
  await context.close();
});

test('without internet from the first tap to the last, then online: saved once', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Playwright cannot switch the internet off for a WebKit service worker',
  );
  await openApp(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await internet(context, false);
  await create(page, 'Wrist curl', await photo(page));
  await page.getByRole('link', { name: 'Add an exercise' }).click();
  await page.getByRole('searchbox').fill('chest stretch');
  const { name, suggested } = exercise('doorway-stretch');
  await page.getByRole('button', { name: `Add to my plan: ${name}` }).click();
  await expect(page.getByRole('button', { name: `In your plan: ${name}` })).toBeVisible();
  await page.goto('/'); // closed and opened again
  await expectPictures(page);
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '/done', 1000);

  await internet(context, true);
  await allSent(page);
  const saved = await onServer(page);
  expect(saved.workouts.filter(({ mine }) => mine)).toMatchObject([
    { name: 'Wrist curl', photo_url: expect.any(String) },
  ]);
  const done = 2 + suggested.reps;
  expect(saved.sessions).toMatchObject([{ done, target: done }]);
  expect(saved.list).toHaveLength(2);
});

test('a guest saves, signs in on a second phone, signs out, and deletes everything', async ({
  page,
  browser,
  baseURL,
}) => {
  const username = newName();
  await openApp(page);
  await create(page, 'Wrist curl', await photo(page));
  await page.getByRole('link', { name: 'Me', exact: true }).click();
  await page.getByRole('link', { name: 'Save my progress' }).click();
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  // The button lies where the last tap was. Nobody types so fast that this could be a double tap.
  await page.clock.runFor(1000);
  await page.getByRole('button', { name: 'Save my progress' }).click();
  await expect(page.getByText('Your account is ready')).toBeVisible();

  const second = await (await browser.newContext({ baseURL })).newPage();
  await openApp(second);
  await create(second, 'Made on the second phone');
  await second.goto('/sign-in');
  await second.getByLabel('Username').fill(username);
  await second.getByLabel('Password', { exact: true }).fill('not the password');
  await second.getByRole('button', { name: 'Sign in' }).click();
  await expect(second.getByText('The username or the password is wrong.')).toBeVisible();
  await second.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await second.getByRole('button', { name: 'Sign in' }).click();
  await expect(second.getByRole('link', { name: 'Wrist curl' })).toBeVisible();
  await expect(second.getByRole('link', { name: 'Made on the second phone' })).toBeVisible();
  await expect(second.getByRole('link', { name: 'Wrist curl' }).locator('img')).toBeVisible();

  await second.getByRole('link', { name: 'Me', exact: true }).click();
  await second.getByRole('button', { name: 'Sign out' }).click();
  await expectFirstPage(second);
  await expect(second.getByText('Wrist curl')).toHaveCount(0);

  await page.goto('/me');
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await page.getByRole('button', { name: 'Yes, delete' }).click();
  await expectFirstPage(page);
  await second.goto('/sign-in');
  await second.getByLabel('Username').fill(username);
  await second.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await second.getByRole('button', { name: 'Sign in' }).click();
  await expect(second.getByText('The username or the password is wrong.')).toBeVisible();
  await second.context().close();
});

test('the demo shows ten days of progress, and leaves nothing behind', async ({ page }) => {
  await openApp(page, '/demo');
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await page.getByRole('link', { name: 'Progress' }).click();
  await expect(page.getByRole('img', { name: /Scores of 10 days/ })).toBeVisible();
  await page.getByRole('link', { name: 'Me', exact: true }).click();
  await page.getByRole('button', { name: 'Leave the demo' }).click();
  await expectFirstPage(page);
});

test('in a pause: one exercise is added and one taken out, and the session goes on with both', async ({
  page,
}) => {
  await openApp(page);
  await create(page, 'Wrist curl');
  await create(page, 'Not today');
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '2 of 2');
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('link', { name: 'Change' }).click();
  await page.getByRole('button', { name: 'Delete: Not today' }).click();
  await page.getByRole('link', { name: 'Add an exercise' }).click();
  await page.getByRole('searchbox').fill('chest stretch');
  const { name, suggested } = exercise('doorway-stretch');
  await page.getByRole('button', { name: `Add to my plan: ${name}` }).click();
  await page.clock.runFor(1000);
  await page.getByRole('button', { name: 'Continue 2 of 2 Wrist curl' }).click();
  await expect(page).toHaveURL('/go');
  await expect(page.getByText('Exercise 1 of 2')).toBeVisible();
  await runUntil(page, `Next: ${name}`);
  await runUntil(page, '/done', 1000);
  await expect(page.getByText('You did 100% of your plan.')).toBeVisible();
  await allSent(page);
  const done = 2 + suggested.reps;
  expect((await onServer(page)).sessions).toMatchObject([{ done, target: done }]);
});

test('the phone’s back key pauses, and never leads to the same page twice', async ({ page }) => {
  await openApp(page, '/progress');
  await page.goto('/');
  await create(page, 'Wrist curl');
  const steps = () => page.evaluate(() => history.length);
  const before = await steps();
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '1 of 2');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.clock.runFor(1000); // the large button is at the same place
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await page.clock.runFor(1000);
  await page.getByRole('button', { name: 'Continue' }).click();
  await runUntil(page, '/done');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  expect(await steps()).toBeLessThanOrEqual(before + 1); // only the step forward to the session

  await page.getByRole('link', { name: 'Add an exercise' }).click();
  await page.getByRole('button', { name: 'Hip', exact: true }).click();
  const take = page.getByRole('button', { name: /^Take these/ }).first();
  await take.click();
  await expect(page.getByRole('listitem')).not.toHaveCount(1);
  await expect(page).toHaveURL('/');
  expect(await steps()).toBeLessThanOrEqual(before + 1);
});

test('closed in the middle of a session: Continue goes on where it was', async ({ page }) => {
  await openApp(page);
  await create(page, 'Wrist curl');
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '2 of 2');
  await page.reload(); // still the address of the session
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await expect(page.getByText('2 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await runUntil(page, '/done');
  await expect(page.getByText('You did 100% of your plan.')).toBeVisible();
});

test.describe('with moving pictures', () => {
  // A small coach, because a thousand pictures of him are painted here.
  test.use({
    contextOptions: { reducedMotion: 'no-preference' },
    viewport: { width: 320, height: 568 },
    deviceScaleFactor: 1,
  });

  test('the coach holds the position still, and lets go at Relax', async ({ page }) => {
    await openApp(page, '/exercises?part=knee');
    const { name } = exercise('straight-leg-raise');
    await page.getByRole('button', { name: `Add to my plan: ${name}` }).click();
    await page.getByRole('button', { name: 'OK, 1 exercise' }).click();
    await page.clock.runFor(1000);
    await page.getByRole('button', { name: 'Start' }).click();
    const coachAt = async (word: string, second: number) => {
      await run(page, phase(page, word, second), 200);
      const canvas = page.locator('main canvas');
      return canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL());
    };
    const held = await coachAt('Hold', 2);
    expect(await coachAt('Hold', 5)).toBe(held);
    expect(await coachAt('Relax', 1)).not.toBe(held);
  });
});
