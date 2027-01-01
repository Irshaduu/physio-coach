import { type BrowserContext, test as base, expect, type Page } from '@playwright/test';
import { tone } from '../web/src/voice/sound';
import { type Language, texts } from './phone';

/**
 * WebKit on Linux plays sounds with GStreamer, which now and then locks up for ever when an MP3 is
 * stopped while it starts. No iPhone has that. So there the voice is silence, as a WAV, that lasts as
 * long as the real sound.
 */
async function withoutMp3(context: BrowserContext): Promise<void> {
  const head = [...new Uint8Array(await tone(0).slice(0, 44).arrayBuffer())];
  await context.addInitScript((head) => {
    const silenceFor = ({ size }: Blob) => {
      const samples = new Uint8Array((size / 5000) * 8000).fill(128); // our MP3s have 5000 bytes a second
      const start = new DataView(new Uint8Array(head).buffer);
      start.setUint32(4, 36 + samples.length, true);
      start.setUint32(40, samples.length, true);
      return new Blob([start, samples], { type: 'audio/wav' });
    };
    const addressOf = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (what) =>
      addressOf(what instanceof Blob && what.type === 'audio/mpeg' ? silenceFor(what) : what);
  }, head);
}

/**
 * What a browser writes by itself when an answer is missing, as it is in many tests, or when a page
 * is left while a sound is still being put away.
 */
const NO_ANSWER =
  /^(Failed to load resource|Fetch API cannot load|Cache API operation failed: Context is stopped)/;

/**
 * Every test of the whole app. It fails when a screen breaks or the app runs into a mistake, even
 * for a moment, on whatever phone of the test: React writes each one into the console.
 */
export const test = base.extend<{ mistakes: undefined }>({
  mistakes: [
    async ({ browser }, use) => {
      const found: string[] = [];
      const newContext = browser.newContext.bind(browser);
      browser.newContext = async (options) => {
        const context = await newContext(options);
        if (browser.browserType().name() === 'webkit') await withoutMp3(context);
        context.on('weberror', (mistake) => found.push(String(mistake.error())));
        context.on('console', (message) => {
          const isPicture = message.page()?.url().endsWith('.png'); // the browser's own page
          if (message.type() !== 'error' || isPicture || NO_ANSWER.test(message.text())) return;
          found.push(message.text());
        });
        return context;
      };
      await use(undefined);
      browser.newContext = newContext;
      expect(found).toEqual([]);
    },
    { auto: true },
  ],
});

/**
 * A phone with a clock that the test moves, so a session with its rests takes seconds. It is always
 * ten in the morning there: a session after midnight does not count for the day.
 */
export async function openApp(page: Page, address = '/'): Promise<void> {
  await page.clock.install({ time: new Date().setHours(10, 0, 0, 0) });
  await page.goto(address);
}

/** What stands out in the bar. The other names there are quieter, all alike. */
export const standsOut = (page: Page): Promise<string[]> =>
  page.locator('nav').evaluate((bar) => {
    const names = [...bar.querySelectorAll(':scope > div > a, :scope > button')];
    const isBright = (each: Element) =>
      getComputedStyle(each).color === getComputedStyle(document.body).color;
    return names.filter(isBright).map((each) => each.textContent);
  });

/** A picture larger than the app keeps, as a camera makes it. */
export async function photo(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(3000, 2000);
    const paint = canvas.getContext('2d');
    if (!paint) throw new Error('No canvas');
    paint.fillStyle = '#c33';
    paint.fillRect(0, 0, 3000, 2000);
    paint.fillStyle = '#fff';
    paint.fillRect(1000, 500, 900, 900);
    const blob = await canvas.convertToBlob({ type: 'image/jpeg' });
    const address = await new Promise<string>((done) => {
      const reader = new FileReader();
      reader.onload = () => done(String(reader.result));
      reader.readAsDataURL(blob);
    });
    return address.split(',')[1] ?? '';
  });
  return Buffer.from(base64, 'base64');
}

type Short = { language?: Language; picture?: Buffer };
/** Fills the form for an own exercise: two times, for two seconds. The form is open already. */
export async function createShort(
  page: Page,
  name: string,
  { language = 'en', picture }: Short = {},
): Promise<void> {
  const text = texts[language];
  await page.getByRole('textbox', { name: text.name, exact: true }).fill(name);
  for (const [field, value] of [
    [text.reps, '2'],
    [text.hold_seconds, '2'],
    [text.rest_seconds, '1'],
  ] as const) {
    await page.getByRole('textbox', { name: field, exact: true }).fill(value);
  }
  if (picture) {
    const file = { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: picture };
    await page.getByLabel(text.choose_photo).setInputFiles(file);
    await expect(page.getByRole('img', { name: text.photo_mine })).toBeVisible();
  }
  await page.getByRole('button', { name: text.create, exact: true }).click();
  await expect(page.getByRole('link', { name })).toBeVisible();
}

/** Makes an own exercise, on the way over the exercises: from the first page, or from Home. */
export async function create(page: Page, name: string, picture?: Buffer): Promise<void> {
  const enter = page.getByRole('button', { name: 'Start without an account' });
  await enter.or(page.getByRole('link', { name: 'Exercises', exact: true })).click();
  await page.getByRole('link', { name: 'Make my own exercise' }).click();
  await createShort(page, name, { picture });
}

/** The first page of all, also after everything was deleted. */
export async function expectFirstPage(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: 'Start without an account' })).toBeVisible();
}

/** Lets the coach run until this address is open, or this text is on the screen. */
export async function runUntil(page: Page, goal: string, step = 500): Promise<void> {
  for (let count = 0; count < 800; count++) {
    if (new URL(page.url()).pathname === goal) return;
    if (!goal.startsWith('/') && (await page.getByText(goal).count())) return;
    await page.clock.runFor(step);
  }
  throw new Error(`Still at ${page.url()}, without "${goal}"`);
}

/** Every picture on the screen is really there, not only its frame. */
export async function expectPictures(page: Page): Promise<void> {
  const pictures = page.locator('main img');
  await expect(pictures.first()).toBeVisible();
  const missing = () =>
    pictures.evaluateAll((all) => {
      const isThere = (each: HTMLImageElement) => each.complete && each.naturalWidth > 0;
      return (all as HTMLImageElement[]).filter((each) => !isThere(each)).map(({ src }) => src);
    });
  await expect.poll(missing).toEqual([]);
}

type Saved = {
  me: { username: string | null; is_guest: boolean };
  workouts: { name: string; photo_url: string | null; mine: boolean }[];
  list: unknown[];
  sessions: { status: string; done: number; target: number }[];
};
/** What the server has of whoever is signed in on this phone. */
export async function onServer(page: Page): Promise<Saved> {
  const ask = async () => {
    const answer = await fetch('/api/bootstrap');
    if (!answer.ok) throw new Error(`The server says ${answer.status}: ${await answer.text()}`);
    return answer.json();
  };
  let saved: Saved | undefined;
  // The app may be getting a new cookie at this moment. A question with the old one is refused.
  await expect(async () => {
    saved = await page.evaluate(ask);
  }).toPass({ timeout: 5_000 });
  return saved as Saved;
}

/** Waits until the phone has nothing left to send. */
export async function allSent(page: Page): Promise<void> {
  await expect
    .poll(async () => {
      await page.clock.runFor(1000);
      return page.evaluate(
        () =>
          new Promise<number>((done, failed) => {
            const open = indexedDB.open('physiocoach');
            open.onerror = () => failed(open.error);
            open.onsuccess = () => {
              const count = open.result.transaction('outbox').objectStore('outbox').count();
              count.onsuccess = () => {
                open.result.close();
                done(count.result);
              };
            };
          }),
      );
    })
    .toBe(0);
}

export const newName = () => `user${Date.now().toString(36)}${Math.floor(Math.random() * 1e6)}`;
export const PASSWORD = 'seven green parrots';

/** Offline and online again. The phone notices, as a real one does. */
export async function internet(context: BrowserContext, on: boolean): Promise<void> {
  await context.setOffline(!on);
}
