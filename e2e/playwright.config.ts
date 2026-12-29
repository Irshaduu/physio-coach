import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/**
 * The whole app: the built phone app with its own server and an empty database, in a phone-sized
 * browser. Run it from web/: npm run build && npm run e2e
 */
const PORT = Number(process.env.E2E_PORT ?? 4173);
const SERVER_PORT = PORT + 1;

const data = resolve(__dirname, '../web/node_modules/.e2e');
if (!process.env.TEST_WORKER_INDEX) {
  rmSync(data, { recursive: true, force: true });
  mkdirSync(data, { recursive: true });
}

// The cloud computer comes with its own Chromium, and without WebKit (the iPhone's browser), until
// scripts/get-webkit.sh has fetched it.
const OWN = '/opt/pw-browsers/chromium';
const executablePath = existsSync(OWN) ? OWN : undefined;
const webkit = process.env.E2E_WEBKIT;

export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  timeout: 20_000,
  expect: { timeout: 5_000 },
  reporter: 'line',
  outputDir: '../web/test-results',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    locale: 'en-GB',
    // A session of twenty minutes passes in seconds. Every picture of the moving coach would be
    // painted all the same, so only the test about him asks for them.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'android', use: { ...devices['Pixel 7'], launchOptions: { executablePath } } },
    // WebKit needs twice the time for the same steps.
    ...(executablePath && !webkit
      ? []
      : [
          {
            name: 'iphone',
            use: { ...devices['iPhone 14'], launchOptions: { executablePath: webkit } },
            timeout: 45_000,
          },
        ]),
  ],
  webServer: [
    {
      command: `uv run server/manage.py migrate -v0 && uv run server/manage.py runserver ${SERVER_PORT} --noreload`,
      cwd: resolve(__dirname, '..'),
      env: {
        DATABASE_URL: process.env.DATABASE_URL ?? `sqlite:///${data}/e2e.sqlite3`,
        NEW_GUESTS_PER_HOUR: '1000',
        GOOGLE_CLIENT_ID: 'e2e', // nobody asks Google, see google.spec.ts
        GOOGLE_CLIENT_SECRET: 'e2e',
      },
      url: `http://127.0.0.1:${SERVER_PORT}/api/health`,
      stderr: 'ignore', // it writes a line for every request
      reuseExistingServer: false,
    },
    {
      command: `npm run preview -- --port ${PORT} --strictPort`,
      cwd: resolve(__dirname, '../web'),
      env: { API: `http://127.0.0.1:${SERVER_PORT}` },
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
    },
  ],
});
