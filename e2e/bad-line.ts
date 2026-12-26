import { createServer, request, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test as base, expect, type Page } from '@playwright/test';
import { createShort, PASSWORD } from './helpers';

/**
 * What the line does with one question. `lost`: the server does the work, but nothing of its answer
 * arrives. `cut`: only the start of the answer arrives, with its cookies. `refused`: nobody is there.
 * A function answers instead of the server, a promise makes the question wait.
 */
export type Trouble = 'lost' | 'cut' | 'refused' | ((answer: ServerResponse) => void);
type Rule = (question: string) => Trouble | undefined | Promise<Trouble | undefined>;

/** A page that somebody else sends instead of our server's answer. */
export const somebodyElses =
  (status: number, html: string): Trouble =>
  (answer) =>
    answer.writeHead(status, { 'Content-Type': 'text/html' }).end(html);

/** A line between the phone and the server that can be as bad as a real one. */
async function badLine(baseURL: string) {
  const line = {
    address: '',
    asked: [] as string[], // "PUT /api/list", in the order they came
    rule: (() => undefined) as Rule,
    /** The first answer to every question that fits gets lost. */
    loseOnce(trouble: Trouble, fits: RegExp) {
      const seen = new Set<string>();
      line.rule = (question) => {
        if (!fits.test(question) || seen.has(question)) return undefined;
        seen.add(question);
        return trouble;
      };
    },
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
  const server = createServer(async (question, answer) => {
    const name = `${question.method} ${question.url}`;
    if (question.url?.startsWith('/api')) line.asked.push(name);
    const parts: Buffer[] = [];
    for await (const part of question) parts.push(part as Buffer);
    const trouble = await line.rule(name);
    if (trouble === 'refused') return void question.socket.destroy();
    if (typeof trouble === 'function') return trouble(answer);
    const { method, url: path, headers } = question;
    const real = request(new URL(path ?? '/', baseURL), { method, headers }, async (from) => {
      const body: Buffer[] = [];
      for await (const part of from) body.push(part as Buffer);
      if (trouble === 'lost') return void question.socket.destroy();
      // One connection for each question, or the browser would send a lost one again by itself.
      const { 'transfer-encoding': _, ...rest } = from.headers;
      answer.writeHead(from.statusCode ?? 502, { ...rest, connection: 'close' });
      if (trouble !== 'cut') return void answer.end(Buffer.concat(body));
      answer.write(' ', () => setTimeout(() => question.socket.destroy(), 50));
    });
    real.on('error', () => question.socket.destroy());
    real.end(Buffer.concat(parts));
  });
  await new Promise<void>((done) => server.listen(0, 'localhost', done));
  line.address = `http://localhost:${(server.address() as AddressInfo).port}`;
  return line;
}

/** Tests that reach the app at `line.address` instead of the usual one. */
export const test = base.extend<{ line: Awaited<ReturnType<typeof badLine>> }>({
  line: async ({ baseURL }, use) => {
    const line = await badLine(baseURL ?? '');
    await use(line);
    line.close();
  },
});

export async function create(page: Page, name: string, picture?: Buffer): Promise<void> {
  await page.getByRole('link', { name: /^(Create my first|Add a) workout$/ }).click();
  await createShort(page, name, { picture });
}

export async function account(page: Page, button: string, username: string): Promise<void> {
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: button }).click();
}

export async function saveAs(page: Page, address: string, username: string): Promise<void> {
  await page.goto(`${address}/save`);
  await account(page, 'Save my progress', username);
  await expect(page.getByText('Your progress is safe')).toBeVisible();
}

/** From now on this page belongs to its service worker, as at the second visit. */
export async function openedTwice(page: Page): Promise<void> {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}
