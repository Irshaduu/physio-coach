import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import hosting from '../vercel.json' with { type: 'json' };
import { APP, COACH } from './src/text/names.ts';

/** Where people find the app. Only the host knows it, and a shared link needs it for its picture. */
const { VERCEL_PROJECT_PRODUCTION_URL: HOST } = process.env;
const ABOUT = `Your home exercise guide. ${COACH.en} takes you through each physiotherapy exercise and counts for you.`;

// The server has to see the address the browser sees, or it refuses every write.
const proxy = {
  '/api': { target: process.env.API ?? 'http://127.0.0.1:8010', changeOrigin: false },
};

const pageHeaders = Object.fromEntries(
  (hosting.headers[0]?.headers ?? []).map(({ key, value }) => [key, value]),
);

/** Android and Chrome on a computer show these before somebody installs the app, as in a store. */
const PICTURES = [
  ['home', 'Your plan, and a coach who shows each exercise'],
  ['session', 'A session: the coach counts out loud'],
  ['jessie', `${COACH.en} knows how your week was`],
  ['progress', 'Your progress, day by day'],
].map(([name, label]) => ({
  src: `/icons/install-${name}.jpg`,
  ...{ sizes: '780x1688', type: 'image/jpeg', form_factor: 'narrow' as const, label },
}));
const WIDE = {
  src: '/icons/install-laptop.jpg',
  ...{ sizes: '2049x1152', type: 'image/jpeg', form_factor: 'wide' as const },
  label: '100 exercises for ten parts of the body',
};

/**
 * Writes the name of the app into the page, whether the server can sign in with Google, and whether an AI
 * answers as Jessie: the app has to know that before it asks.
 */
const page: Plugin = {
  name: 'page',
  transformIndexHtml(empty) {
    const page = empty
      .replaceAll('%APP%', APP)
      .replaceAll('%ABOUT%', ABOUT)
      .replace('%ADDRESS%', HOST ? `https://${HOST}` : '');
    const google = process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET;
    const said = `${google ? ' data-google="on"' : ''}${process.env.JESSIE_AI ? ' data-ai="on"' : ''}`;
    return page.replace('<html', `<html${said}`);
  },
};

export default defineConfig(({ mode }) => {
  // The review build runs inside another page: no server, no service worker, no addresses.
  const review = mode === 'review';
  return {
    base: review ? './' : '/',
    // The same tables, built for browsers of our time: smaller, and quicker to read.
    resolve: { alias: { dexie: 'dexie/dist/modern/dexie.mjs' } },
    plugins: [
      react(),
      page,
      tailwindcss(),
      VitePWA({
        disable: review,
        // A new version waits until nobody looks at the app, or until "Update now" in Me: see src/update.ts.
        // At once would stop a workout or wipe a half-typed form.
        registerType: 'prompt',
        includeManifestIcons: false, // only installing needs the large ones
        injectRegister: null,
        manifest: {
          name: APP,
          short_name: APP,
          description: ABOUT,
          id: '/',
          start_url: '/',
          categories: ['health', 'fitness'],
          screenshots: [...PICTURES, WIDE],
          display: 'standalone',
          background_color: '#07130f',
          theme_color: '#07130f',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            {
              src: '/icons/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: [
            '**/*.{js,css,html,woff2}',
            'library/*.svg',
            'jessie/*.webp',
            'icons/icon-192.png',
          ],
          clientsClaim: true, // from the first visit on, before the page is opened again
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/(api|admin|static)\//],
          cleanupOutdatedCaches: true,
        },
      }),
    ],
    // At first there is only one code file, so nothing has to be loaded ahead in old browsers.
    build: {
      target: ['chrome111', 'safari16.4'],
      modulePreload: { polyfill: false },
      chunkSizeWarningLimit: 1000, // scripts/check-size.mjs watches what is really sent
    },
    server: { proxy, fs: { allow: ['.', '../shared'] } },
    // The whole-app tests run under the same security policy as on the host.
    preview: { proxy, headers: pageHeaders },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['src/test-setup.ts'],
      restoreMocks: true,
    },
  };
});
