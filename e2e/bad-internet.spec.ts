import { expect, type Page } from '@playwright/test';
import { account, openedTwice, saveAs, somebodyElses, test } from './bad-line';
import {
  allSent,
  create,
  expectFirstPage,
  newName,
  onServer,
  openApp,
  photo,
  runUntil,
} from './helpers';
import { exercise } from './phone';

const HALF_A_MINUTE = 30_500;
const HOUR = 60 * 60 * 1000;

/** How many changes wait on this phone, and how many were refused. */
function waiting(page: Page): Promise<number[]> {
  return page.evaluate(
    () =>
      new Promise<number[]>((done) => {
        const open = indexedDB.open('physiocoach');
        open.onsuccess = () => {
          const read = open.result.transaction(['outbox', 'problems']);
          const counts = ['outbox', 'problems'].map((table) => read.objectStore(table).count());
          read.oncomplete = () => {
            open.result.close();
            done(counts.map((count) => count.result));
          };
        };
      }),
  );
}

/** Lets the phone try again and again, as it does twice a minute, until nothing waits. */
async function sentInTheEnd(page: Page): Promise<void> {
  await expect
    .poll(
      async () => {
        const now = await waiting(page);
        if (now[0]) await page.clock.runFor(HALF_A_MINUTE);
        return now;
      },
      { intervals: [400], timeout: 15_000 },
    )
    .toEqual([0, 0]);
}

const names = (saved: { workouts: { name: string }[] }) =>
  saved.workouts.map(({ name }) => name).sort();

test('the first answer to every change gets lost: all of it is stored once', async ({
  page,
  line,
}) => {
  line.loseOnce('lost', /^(PUT|POST|PATCH)|bootstrap/);
  await openApp(page, line.address);
  await create(page, 'Wrist curl', await photo(page));
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '/done');
  await sentInTheEnd(page);
  const saved = await onServer(page);
  expect(saved.workouts).toMatchObject([{ name: 'Wrist curl', photo_url: expect.any(String) }]);
  expect(saved.list).toHaveLength(1);
  expect(saved.sessions).toMatchObject([{ done: 2, target: 2 }]);
});

test('the answers to saving, signing in and signing out get lost: trying again works', async ({
  page,
  line,
  browser,
}) => {
  const username = newName();
  const failed = page.getByText('There is no internet, or our server does not answer.');
  line.loseOnce('lost', /auth\/(save|sign)/);
  await openApp(page, line.address);
  await create(page, 'From the first phone');
  await allSent(page);
  await page.goto(`${line.address}/save`);
  await account(page, 'Make an account', username);
  await expect(failed).toBeVisible();
  await page.clock.runFor(1000); // to read it; twice at once would be shaky hands
  await page.getByRole('button', { name: 'Make an account' }).click();
  await expect(page.getByText('Your account is ready')).toBeVisible();

  const second = await (await browser.newContext()).newPage();
  await openApp(second, line.address);
  await create(second, 'From the second phone');
  await allSent(second);
  await second.goto(`${line.address}/sign-in`);
  await account(second, 'Sign in', username);
  await expect(second.getByRole('alert')).toContainText('There is no internet');
  await second.clock.runFor(1000);
  await second.getByRole('button', { name: 'Sign in' }).click();
  await expect(second.getByRole('link', { name: 'From the first phone' })).toBeVisible();
  await expect.poll(() => waiting(second)).toEqual([0, 0]);
  expect(names(await onServer(second))).toEqual(['From the first phone', 'From the second phone']);
  await second.context().close();

  await page.goto(`${line.address}/me`);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(failed).toBeVisible();
  await page.clock.runFor(1000);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expectFirstPage(page);
});

for (const [what, trouble] of [
  ['a hotel’s sign-in page for every address', somebodyElses(200, '<h1>Welcome</h1>')],
  ['a server that is down', somebodyElses(502, '<h1>Bad gateway</h1>')],
] as const) {
  test(`${what}: the app works, asks twice a minute, and then sends all`, async ({
    page,
    line,
  }) => {
    await page.goto(line.address);
    await openedTwice(page);
    await page.clock.install();
    line.rule = () => trouble;
    await page.goto(line.address);
    await create(page, 'Wrist curl');
    await page.getByRole('button', { name: 'Start' }).click();
    await runUntil(page, '/done');

    line.asked = [];
    for (let round = 0; round < 12; round++) {
      const before = line.asked.length;
      await page.clock.runFor(HALF_A_MINUTE);
      const asked = async () => {
        await page.clock.runFor(1000); // the half minute begins when the last answer has come
        return line.asked.length;
      };
      await expect.poll(asked, { intervals: [50] }).toBeGreaterThan(before);
    }
    expect(line.asked.length).toBeLessThanOrEqual(12 * 4); // a few questions each time, no more
    expect((await waiting(page))[1]).toBe(0);

    line.rule = () => undefined;
    await page.goto(line.address);
    await sentInTheEnd(page);
    const saved = await onServer(page);
    expect(names(saved)).toEqual(['Wrist curl']);
    expect(saved.sessions).toMatchObject([{ done: 2, target: 2 }]);
  });
}

test('nothing is asked while nothing waits', async ({ page, line }) => {
  await openApp(page, line.address);
  await create(page, 'Wrist curl');
  await allSent(page);
  line.asked = [];
  await page.clock.runFor(3 * HOUR);
  await page.goto(line.address);
  await expect.poll(() => line.asked).toEqual(['GET /api/bootstrap']); // once, after some hours
  await page.goto(`${line.address}/progress`);
  await expect(page.getByRole('heading', { name: 'My progress' })).toBeVisible();
  expect(line.asked).toHaveLength(1);
});

test('the server sleeps when somebody new comes: everything works at once', async ({
  page,
  line,
}) => {
  let wake = () => {};
  const awake = new Promise<undefined>((done) => {
    wake = () => done(undefined);
  });
  line.rule = (question) => (question.includes('/api') ? awake : undefined);
  await openApp(page, line.address);
  await create(page, 'Wrist curl');
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '/done');
  wake();
  await sentInTheEnd(page);
  expect((await onServer(page)).sessions).toHaveLength(1);
});

test('two tabs save at once, and the app is opened again and again while it sends', async ({
  page,
  line,
  context,
}) => {
  await page.goto(line.address);
  await create(page, 'One', await photo(page));
  for (let time = 0; time < 5; time++) await page.reload();
  const second = await context.newPage();
  await second.goto(line.address);
  await Promise.all([create(page, 'Two'), create(second, 'Three')]);
  await expect.poll(() => waiting(page)).toEqual([0, 0]);
  const saved = await onServer(page);
  expect(names(saved)).toEqual(['One', 'Three', 'Two']);
  expect(saved.list).toHaveLength(3);
});

test('two phones change the same things: both end up the same, and no exercise is lost', async ({
  page,
  line,
  browser,
}) => {
  const username = newName();
  await openApp(page, line.address);
  await create(page, 'One');
  await saveAs(page, line.address, username);
  const second = await (await browser.newContext()).newPage();
  await openApp(second, `${line.address}/sign-in`);
  await account(second, 'Sign in', username);
  await expect(second.getByRole('link', { name: 'One' })).toBeVisible();

  await page.goto(line.address);
  await create(page, 'Two');
  await allSent(page);
  await second.getByRole('link', { name: 'One' }).click();
  await second.getByRole('textbox', { name: 'Name', exact: true }).fill('One, changed');
  const file = { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: await photo(second) };
  await second.getByLabel('Choose a photo').setInputFiles(file);
  await expect(second.getByRole('img')).toBeVisible();
  await second.getByRole('button', { name: 'Save' }).click();
  await expect(second.getByRole('link', { name: 'One, changed' })).toBeVisible();
  await allSent(second);

  for (const phone of [page, second]) {
    await phone.clock.runFor(2 * HOUR);
    await phone.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // to the front
    await expect(phone.getByRole('link', { name: 'Two' })).toBeVisible();
    await expect(phone.getByRole('link', { name: 'One, changed' }).locator('img')).toBeVisible();
  }
  await second.context().close();
});

test('the browser threw the phone’s data away: it comes back, with what was made since', async ({
  page,
  line,
}) => {
  await openApp(page, line.address);
  await create(page, 'Wrist curl');
  await allSent(page);
  await page.goto(`${line.address}/icons/icon-192.png`); // the same place, without the app
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        indexedDB.deleteDatabase('physiocoach').onsuccess = () => done();
      }),
  );
  line.rule = (question) => (question.includes('/api') ? 'refused' : undefined);
  await page.goto(line.address);
  await create(page, 'Made without the old data');
  line.rule = () => undefined;
  await sentInTheEnd(page);
  await expect(page.getByRole('link', { name: 'Wrist curl' })).toBeVisible();
  expect(names(await onServer(page))).toEqual(['Made without the old data', 'Wrist curl']);
});

test('every address opens without internet, and every picture', async ({ page, line }) => {
  test.setTimeout(60_000); // the app is opened fifteen times
  await page.goto(line.address);
  await create(page, 'Wrist curl');
  const change = await page.getByRole('link', { name: 'Wrist curl' }).getAttribute('href');
  await openedTwice(page);
  line.rule = () => 'refused';
  const { id, name } = exercise('quad-set');
  for (const [address, title] of [
    ['/', /^1 exercise, about/],
    ['/plan', 'My plan'],
    ['/exercises', 'Exercises'],
    [`/exercises/${id}`, name],
    ['/new', 'My own exercise'],
    [change, 'Change my exercise'],
    ['/go', /^1 exercise, about/], // no session is running
    ['/done', 'Good work'],
    ['/progress', 'My progress'],
    ['/me', 'Me'],
    ['/save', 'Make an account'],
    ['/sign-in', 'Sign in'],
    ['/demo', 'Demo'],
    ['/nothing-here', /^1 exercise, about/],
  ] as const) {
    await page.goto(line.address + address);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  }

  await page.goto(`${line.address}/exercises?part=knee`);
  await expect(page.getByRole('link', { name })).toBeVisible();
  const missing = () =>
    page.evaluate(async () => {
      const pictures = [...document.querySelectorAll<HTMLImageElement>('main img')];
      const shown = pictures.map(async (each) => {
        each.loading = 'eager';
        await each.decode();
      });
      const all = await Promise.allSettled(shown);
      return pictures.length ? all.filter(({ status }) => status === 'rejected').length : -1;
    });
  expect(await missing()).toBe(0);
});
