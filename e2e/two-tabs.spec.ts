import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect } from '@playwright/test';
import { create, openedTwice, saveAs, test } from './bad-line';
import { newName, openApp, runUntil } from './helpers';

test('an update waits for a tap, also when the tap comes in another tab', async ({
  page,
  line,
  context,
}) => {
  await page.goto(line.address);
  await create(page, 'Wrist curl');
  await openedTwice(page);
  const worker = readFileSync(resolve(__dirname, '../web/dist/sw.js'), 'utf8');
  line.rule = (question) =>
    question === 'GET /sw.js'
      ? (answer) =>
          answer.writeHead(200, { 'Content-Type': 'text/javascript' }).end(`${worker}\n// newer`)
      : undefined;
  await page.goto(`${line.address}/me`);
  await expect(page.getByText('A new version is ready.')).toBeVisible();
  await page.getByRole('link', { name: 'Workouts' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();

  const second = await context.newPage();
  await second.goto(`${line.address}/me`);
  await expect(second.getByText('A new version is ready.')).toBeVisible();
  const reloaded = page.waitForEvent('load', { timeout: 1500 }).then(
    () => true,
    () => false,
  );
  await second.getByRole('button', { name: 'Update now' }).click();
  await expect(second.getByText('A new version is ready.')).toHaveCount(0);
  expect(await reloaded).toBe(false); // it would stop the workout
});

test('signed out in one tab while another one counts: the next person sees nothing of it', async ({
  page,
  line,
  context,
}) => {
  await openApp(page, line.address);
  await create(page, 'A private name');
  await saveAs(page, line.address, newName());
  await page.goto(line.address);
  await page.getByRole('button', { name: 'Start' }).click();
  await runUntil(page, '1 of 2 times');
  const second = await context.newPage();
  await second.goto(`${line.address}/me`);
  await second.getByRole('button', { name: 'Sign out' }).click();
  await expect(second.getByRole('link', { name: 'Create my first workout' })).toBeVisible();
  for (let step = 0; step < 60; step++) await page.clock.runFor(500); // the first tab goes on

  await second.goto(`${line.address}/progress`);
  await expect(second.getByText('After your first session you see here')).toBeVisible();
  await second.goto(line.address);
  await expect(second.getByRole('link', { name: 'Create my first workout' })).toBeVisible();
  await expect(second.getByText('A private name')).toHaveCount(0);
});
