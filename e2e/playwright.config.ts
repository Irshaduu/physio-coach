import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

/** The whole app, built, in a phone-sized browser. Run it from web/: npm run build && npm run e2e */
const PORT = Number(process.env.E2E_PORT ?? 4173);

// The cloud computer comes with its own Chromium, and without WebKit (the iPhone's browser).
const OWN = '/opt/pw-browsers/chromium';
const executablePath = existsSync(OWN) ? OWN : undefined;

export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  timeout: 20_000,
  expect: { timeout: 5_000 },
  reporter: 'line',
  outputDir: '../web/test-results',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'off', locale: 'en-GB' },
  projects: [
    { name: 'android', use: { ...devices['Pixel 7'], launchOptions: { executablePath } } },
    ...(executablePath ? [] : [{ name: 'iphone', use: { ...devices['iPhone 14'] } }]),
  ],
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort`,
    cwd: '../web',
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
