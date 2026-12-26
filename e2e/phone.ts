import { expect, type Page } from '@playwright/test';
import library from '../shared/library.json';
import { en } from '../web/src/text/en';
import { ml } from '../web/src/text/ml';

/** A phone filled for the tests of single screens, and the coach on it. */

export type Language = 'en' | 'ml';
export type Tools = { page: Page; text: typeof en; language: Language };

export const texts = { en, ml };
export const NAMES = {
  en: ['Wrist curl', 'Straighten both knees slowly while sitting on the edge of the bed'],
  ml: ['കൈത്തണ്ട മടക്കൽ', 'കട്ടിലിന്റെ അരികിൽ ഇരുന്ന് രണ്ട് മുട്ടും പതുക്കെ നിവർത്തുക'],
};
export const ME = {
  id: 0,
  username: null as string | null,
  name: 'Asha',
  is_guest: true,
  is_demo: false,
  has_google: false,
  daily_goal: 1,
};
export const id = (number: number) => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;

type Row = Record<string, unknown>;
/** Puts rows into the phone's own tables, as if they had always been there. */
export async function put(page: Page, rows: Record<string, Row[]>): Promise<void> {
  await page.evaluate(
    (rows) =>
      new Promise<void>((done, failed) => {
        const open = indexedDB.open('physiocoach');
        open.onsuccess = () => {
          const work = open.result.transaction(Object.keys(rows), 'readwrite');
          for (const [table, all] of Object.entries(rows)) {
            for (const row of all) work.objectStore(table).put(row);
          }
          work.oncomplete = () => {
            open.result.close();
            done();
          };
          work.onerror = () => failed(work.error);
        };
      }),
    rows,
  );
}

type Phone = { mine?: number; ready?: number; me?: Partial<typeof ME>; days?: number[] };

/** Opens the app on a phone that has workouts and, so many days ago, sessions. No server. */
export async function phone(
  { page, language }: Tools,
  address: string,
  has: Phone = {},
): Promise<void> {
  await page.route('**/api/**', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const own = NAMES[language].slice(0, has.mine ?? 0).map((name, index) => ({
    id: id(index + 1),
    name,
    description: texts[language].how_example,
    mine: true,
    name_ml: '',
    description_ml: '',
    body_part: null,
    photo_url: null,
  }));
  const ready = library.workouts.slice(0, has.ready ?? 0).map((each) => ({
    ...each,
    mine: false,
    photo_url: each.static_photo,
  }));
  const numbers = { reps: 4, hold_seconds: 10, rest_seconds: 5 };
  const now = await page.evaluate(() => Date.now());
  await put(page, {
    workouts: [...own, ...ready],
    list: [...own, ...ready].map((each, position) => ({
      workout_id: each.id,
      position,
      ...numbers,
    })),
    sessions: (has.days ?? []).map((ago) => ({
      id: id(1000 + ago),
      started_at: new Date(now - ago * 86_400_000).toISOString(),
      utc_offset_minutes: 0,
      status: 'finished',
      daily_goal: 1,
      done: 20 - (ago % 11),
      target: 20,
    })),
    settings: [{ key: 'me', value: { ...ME, language, ...has.me } }],
  });
  await page.goto(address);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

/** Starts the list and lets the coach run until this is true. */
export async function coach(tools: Tools, until: () => Promise<boolean>, has: Phone = { mine: 2 }) {
  const { page, text } = tools;
  await phone(tools, '/', has);
  await page.getByRole('button', { name: text.start }).click();
  await run(page, until);
}

export async function run(page: Page, until: () => Promise<boolean>) {
  for (let step = 0; step < 700; step++) {
    if (await until()) return;
    await page.clock.runFor(300);
  }
  throw new Error('The coach never came there');
}
export const phase = (page: Page, word: string, second?: number) => async () =>
  (await page.getByText(word, { exact: true }).count()) > 0 &&
  (!second || (await page.getByText(String(second), { exact: true }).count()) > 0);

export const TEN = [0, 1, 2, 4, 5, 6, 7, 8, 9, 10];
export const many = (count: number) => Array.from({ length: count }, (_, index) => index + 1);
export const hour = (hour: number) => new Date(Date.UTC(2026, 11, 26, hour));
export const ACCOUNT = { is_guest: false, username: 'asha.wellington-krishnan' };

/** Fills in the account form and sends it to a server that answers like this. */
export async function refused({ page }: Tools, status: number, code: string, field?: string) {
  await page.route('**/api/**', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status, json: { code, detail: '', field: field ?? null } })
      : route.fulfill({ status: 401, json: { code: 'signed_out', detail: '' } }),
  );
  await send(page);
}
export async function send(page: Page) {
  await page.locator('#username').fill('asha.wellington');
  await page.locator('#password').fill('seven green parrots');
  await page.locator('button[type=submit]').click();
  await expect(page.locator('[role=alert]')).toBeVisible();
}
