import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import hosting from '../vercel.json' with { type: 'json' };

// The server has to see the address the browser sees, or it refuses every write.
const proxy = {
  '/api': { target: process.env.API ?? 'http://127.0.0.1:8010', changeOrigin: false },
};

const pageHeaders = Object.fromEntries(
  (hosting.headers[0]?.headers ?? []).map(({ key, value }) => [key, value]),
);

/** Tells the app whether the server can sign in with Google. It has to know that before it asks. */
const google: Plugin = {
  name: 'google',
  transformIndexHtml(page) {
    const isOn = process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET;
    return isOn ? page.replace('<html', '<html data-google="on"') : page;
  },
};

export default defineConfig(({ mode }) => {
  // The review build runs inside another page: no server, no service worker, no addresses.
  const review = mode === 'review';
  return {
    base: review ? './' : '/',
    plugins: [
      react(),
      google,
      tailwindcss(),
      VitePWA({
        disable: review,
        // A new version waits until the app is closed, or until "Update now" in Me. The page never
        // reloads by itself: that would stop a workout or wipe a half-typed form.
        registerType: 'prompt',
        includeManifestIcons: false, // only installing needs the large ones
        injectRegister: null,
        manifest: {
          name: 'PhysioCoach',
          short_name: 'PhysioCoach',
          description:
            'Physiotherapy exercises at home, with a coach who shows them and counts for you.',
          start_url: '/',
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
          globPatterns: ['**/*.{js,css,html,woff2}', 'library/*.svg', 'icons/icon-192.png'],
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
