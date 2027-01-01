import { expect, type Page } from '@playwright/test';
import type { Numbers } from '../web/src/api/types';
import { db } from '../web/src/db/schema';
import { EXERCISES, type Exercise, picturePath } from '../web/src/library';
import { words as en } from '../web/src/text/en';
import { ask as askEn } from '../web/src/text/en/ask';
import { words as indonesian } from '../web/src/text/id';
import { ask as askId } from '../web/src/text/id/ask';
import { ALL, type Language } from '../web/src/text/languages';
import { words as ml } from '../web/src/text/ml';
import { ask as askMl } from '../web/src/text/ml/ask';
import { WITH_GOOGLE } from '../web/src/text/names';
import { learn, type Texts } from '../web/src/text/texts';
import type { AskWords, LanguageFile } from '../web/src/text/types';

/** A phone filled for the tests of single screens, and the coach on it. */

/** The tests have the words of all languages at once. The compiler says when one is missing here. */
const FILES: Record<Language, LanguageFile> = { en, ml, id: indonesian };
for (const language of ALL) learn(language, FILES[language]);
/** What the coach answers. */
export const answers: Record<Language, AskWords> = { en: askEn, ml: askMl, id: askId };
const of = <T>(what: (file: LanguageFile, language: Language) => T) =>
  Object.fromEntries(ALL.map((each) => [each, what(FILES[each], each)])) as Record<Language, T>;

export { ALL, type Language };
export const texts = of(({ screens }) => screens);
export type Tools = { page: Page; text: Texts; language: Language };
type Word =
  | { [Key in keyof Texts]: Texts[Key] extends string ? Key : never }[keyof Texts]
  | 'with_google'
  | 'ai_yes'
  | 'ai_no';
/** What stands on a button. Google's has the same words in every language. */
export const wordOf = (text: Texts, word: Word): string => {
  const { ai } = answers[ALL.find((each) => texts[each] === text) ?? 'en'];
  return { with_google: WITH_GOOGLE, ai_yes: ai.yes, ai_no: ai.no, ...text }[word];
};

export type State = {
  name: string;
  /** Has to be in sight at once, also on the smallest phone. */
  main?: Word[];
  open: (tools: Tools) => Promise<void>;
};

/** The longest step that is still allowed as a name. */
const longName = ({ library }: LanguageFile) =>
  Object.values(library.exercises)
    .flatMap(({ steps }) => steps)
    .filter((step) => step.length <= 80)
    .reduce((longest, step) => (step.length > longest.length ? step : longest));
/** What somebody called their own exercises: a short name and a long one. */
export const NAMES = of((file) => [file.screens.name_example, longName(file)]);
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

/** An exercise of the library, by its short name. */
export function exercise(slug: string): Exercise {
  const found = EXERCISES.find((each) => each.slug === slug);
  if (!found) throw new Error(`No exercise "${slug}"`);
  return found;
}

type Row = Record<string, unknown>;
/** The app's own tables, and what is in them. */
const TABLES = db.tables.map(({ name, schema: { primKey, indexes } }) => ({
  name,
  options: { keyPath: primKey.keyPath, autoIncrement: primKey.auto },
  indexes: indexes.map(({ name, keyPath, unique }) => ({ name, keyPath, options: { unique } })),
}));
type Filled = { version: number; tables: typeof TABLES; rows: Record<string, Row[]> };

/** Runs in the page before the app, and does something only the first time. */
function fill({ version, tables, rows }: Filled): void {
  const open = indexedDB.open('physiocoach', version);
  open.onupgradeneeded = () => {
    for (const { name, options, indexes } of tables) {
      const table = open.result.createObjectStore(name, options as IDBObjectStoreParameters);
      for (const each of indexes) {
        table.createIndex(each.name, each.keyPath as string | string[], each.options);
      }
      for (const row of rows[name] ?? []) table.put(row);
    }
  };
  open.onsuccess = () => open.result.close();
}

/** Puts more rows into the tables, on a phone that is open already. */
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

export type Phone = {
  /** How many exercises of their own. */
  mine?: number;
  /** Exercises of the library: so many, or these. */
  ready?: number | string[];
  numbers?: Partial<Numbers>;
  me?: Partial<typeof ME>;
  /** So many days ago there was a session. */
  days?: number[];
  /** Nobody has chosen yet how to go on: the first page. */
  isNew?: boolean;
  /** An AI answers as Jessie. `asks`: nobody has said yet whether it may. */
  ai?: 'asks' | 'may';
};

/** As online, where the build has the keys: Google can be used, or an AI answers. */
const isOn = (what: 'google' | 'ai') =>
  new MutationObserver((_, self) => {
    if (!document.documentElement) return;
    document.documentElement.dataset[what] = 'on';
    self.disconnect();
  }).observe(document, { childList: true });
export const switchOn = (page: Page, what: 'google' | 'ai') => page.addInitScript(isOn, what);

/** Opens the app on a phone that has all this already. No server. */
export async function phone(
  { page, language }: Tools,
  address: string,
  has: Phone = {},
): Promise<void> {
  await page.route('**/api/**', (route) => route.abort());
  const own = NAMES[language].slice(0, has.mine ?? 0).map((name, index) => ({
    id: id(index + 1),
    name,
    description: texts[language].how_example,
    mine: true,
    body_part: index ? 'knee' : null,
    photo_url: null,
    suggested: null,
  }));
  const { ready = 0 } = has;
  const library = typeof ready === 'number' ? EXERCISES.slice(0, ready) : ready.map(exercise);
  const chosen = library.map((each) => ({
    ...each,
    mine: false,
    photo_url: picturePath(each),
  }));
  const now = await page.evaluate(() => Date.now());
  const rows = {
    workouts: [...own, ...chosen],
    list: [...own, ...chosen].map(({ id, suggested }, position) => ({
      workout_id: id,
      position,
      reps: 4,
      hold_seconds: 10,
      rest_seconds: 5,
      both_sides: suggested?.both_sides ?? false,
      ...has.numbers,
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
    settings: [
      { key: 'me', value: { ...ME, language, ...has.me } },
      ...(has.isNew ? [] : [{ key: 'entered', value: true }]),
      ...(has.ai === 'may' ? [{ key: 'wants_ai', value: true }] : []),
    ],
  };
  // Dexie calls its first version 10.
  await page.addInitScript(fill, { version: db.verno * 10, tables: TABLES, rows });
  await switchOn(page, 'google');
  if (has.ai) await switchOn(page, 'ai');
  await page.goto(address);
  // Only the tables know the language here. The app reads them, and then it gets the words.
  await expect(page.locator('html')).toHaveAttribute('lang', language);
  await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
}

/** Starts the plan and lets the coach run until this is true. */
export async function coach(tools: Tools, until: () => Promise<boolean>, has: Phone = { mine: 2 }) {
  const { page, text } = tools;
  await phone(tools, '/', has);
  await page.getByRole('button', { name: text.start, exact: true }).click();
  await run(page, until);
}

/** Home, with a session that waits in its first hold. */
export async function paused(tools: Tools, has?: Phone): Promise<void> {
  const { page, text } = tools;
  await coach(tools, phase(page, has?.ready ? text.relax : text.hold, 3), has);
  await page.getByRole('button', { name: text.pause, exact: true }).click();
  await expect(page.getByRole('heading', { name: text.paused })).toBeVisible();
}

/** Every second of a session is seen, and no more: the tests wait for a hundred of them. */
export async function run(page: Page, until: () => Promise<boolean>, step = 800) {
  for (let done = 0; done < 200_000; done += step) {
    if (await until()) return;
    await page.clock.runFor(step);
  }
  throw new Error('The coach never came there');
}

/** What Chrome says where the app can be installed. */
export const canInstall = ({ page }: Tools) =>
  page.evaluate(() => void window.dispatchEvent(new Event('beforeinstallprompt')));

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
