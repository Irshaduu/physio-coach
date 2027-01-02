import { type Browser, expect, type Page } from '@playwright/test';
import { account, saveAs, test } from './bad-line';
import { allSent, create, newName, onServer, openApp, photo } from './helpers';

const HOUR = 60 * 60 * 1000;

/** One more device of the same person, signed in. */
async function signedIn(browser: Browser, address: string, username: string): Promise<Page> {
  const second = await (await browser.newContext()).newPage();
  await openApp(second, `${address}/sign-in`);
  await account(second, 'Sign in', username);
  return second;
}

/** The plan as it stands on Home: "Chin tuck 10 times, hold 5 s". */
const plan = (page: Page) =>
  page.getByRole('region', { name: 'My plan' }).getByRole('listitem').allTextContents();

test('a plan of ready-made exercises: whatever is done on one device is on the other one, too', async ({
  page,
  line,
  browser,
}) => {
  const username = newName();
  await openApp(page, line.address);
  await page.getByRole('button', { name: 'Start without an account' }).click();
  await page.goto(`${line.address}/exercises?part=neck`);
  const add = async (name: string) => {
    await page.getByRole('button', { name: `Add to my plan: ${name}` }).click();
    await expect(page.getByRole('button', { name: `In your plan: ${name}` })).toBeVisible();
  };
  await add('Chin tuck');
  await add('Turn your head');
  await saveAs(page, line.address, username);
  const second = await signedIn(browser, line.address, username);
  await expect(second.getByRole('link', { name: /Turn your head/ })).toBeVisible();

  // On the first one more exercises, and another number.
  await page.goto(`${line.address}/exercises?part=neck`);
  await add('Ear to shoulder');
  await page.getByRole('link', { name: /^Turn your head/ }).click();
  await page.getByRole('button', { name: 'Times: more' }).click();
  await allSent(page);
  // The second one was open all the time, and knows nothing of it.
  const moreOnTheSecond = async () => {
    await second
      .getByRole('link', { name: /Chin tuck/ })
      .first()
      .click();
    await second.getByRole('button', { name: 'Times: more' }).click();
    await allSent(second);
    await second.getByRole('button', { name: 'Back' }).click();
  };
  const are = (names: RegExp[]) => names.map((each) => expect.stringMatching(each));
  await moreOnTheSecond();
  const three = are([/^Chin tuck 11 times/, /^Turn your head 6 times/, /^Ear to shoulder/]);
  await expect.poll(() => plan(second)).toEqual(three);
  await page.clock.runFor(61_000);
  await page.goto(line.address);
  await expect.poll(() => plan(page)).toEqual(three);

  // One of them hurts, and is taken out. It must not come back from the other one.
  await page.getByRole('link', { name: /^Turn your head/ }).click();
  await page.getByRole('button', { name: 'Take out of my plan' }).click();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  await page.clock.runFor(7000); // until it is gone
  await expect.poll(async () => (await onServer(page)).list.length).toBe(2);
  await moreOnTheSecond();
  const two = are([/^Chin tuck 12 times/, /^Ear to shoulder/]);
  await expect.poll(() => plan(second)).toEqual(two);
  expect((await onServer(page)).list).toHaveLength(2);
  await second.context().close();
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
  const second = await signedIn(browser, line.address, username);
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
