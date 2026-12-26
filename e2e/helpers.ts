import { type BrowserContext, expect, type Page } from '@playwright/test';

/** A phone with a clock that the test moves, so a workout with its breaks takes seconds. */
export async function openApp(page: Page, address = '/'): Promise<void> {
  await page.clock.install();
  await page.goto(address);
}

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

type Texts = {
  name: string;
  change: string;
  reps: string;
  hold: string;
  rest: string;
  choose: string;
  create: string;
};
const ENGLISH: Texts = {
  name: 'Name',
  change: 'Change',
  reps: 'Times',
  hold: 'Hold, seconds',
  rest: 'Rest, seconds',
  choose: 'Choose photo',
  create: 'Create',
};
export const MALAYALAM: Texts = {
  name: 'പേര്',
  change: 'മാറ്റുക',
  reps: 'തവണ',
  hold: 'പിടിക്കുക, സെക്കൻഡ്',
  rest: 'വിശ്രമം, സെക്കൻഡ്',
  choose: 'ഗാലറിയിൽ നിന്ന് എടുക്കുക',
  create: 'ഉണ്ടാക്കുക',
};

/** Fills the form for a new workout of one short repetition. The form is open already. */
export async function createShort(
  page: Page,
  name: string,
  { text = ENGLISH, picture }: { text?: Texts; picture?: Buffer } = {},
): Promise<void> {
  await page.getByRole('textbox', { name: text.name, exact: true }).fill(name);
  await page.getByRole('button', { name: text.change }).click();
  for (const [field, value] of [
    [text.reps, '2'],
    [text.hold, '2'],
    [text.rest, '1'],
  ] as const) {
    await page.getByRole('textbox', { name: field, exact: true }).fill(value);
  }
  if (picture) {
    const file = { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: picture };
    await page.getByLabel(text.choose).setInputFiles(file);
    await expect(page.getByRole('img')).toBeVisible();
  }
  await page.getByRole('button', { name: text.create, exact: true }).click();
  await expect(page.getByRole('link', { name })).toBeVisible();
}

/** Lets the coach run until this address is open, or this text is on the screen. */
export async function runUntil(page: Page, goal: string): Promise<void> {
  for (let step = 0; step < 800; step++) {
    if (new URL(page.url()).pathname === goal) return;
    if (!goal.startsWith('/') && (await page.getByText(goal).count())) return;
    await page.clock.runFor(500);
  }
  throw new Error(`Still at ${page.url()}, without "${goal}"`);
}

/** What the server has of whoever is signed in on this phone. */
export async function onServer(page: Page): Promise<{
  me: { username: string | null; is_guest: boolean };
  workouts: { name: string; photo_url: string | null; mine: boolean }[];
  list: unknown[];
  sessions: { done: number; target: number }[];
}> {
  return page.evaluate(async () => (await fetch('/api/bootstrap')).json());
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
