import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app';
import { openPhone, startSync } from './db';
import { fetchLanguage, firstLanguage } from './text';
import './index.css';
import './theme'; // dark or light, before anything is painted
import './update'; // opens without internet from now on

async function start() {
  if (import.meta.env.MODE === 'sample') {
    const { fillPhone } = await import('./sample');
    await fillPhone();
  }
  await openPhone();
  startSync();
}

void start();

const FOR_THE_WORDS = 8000; // then the app opens in English, and changes when they are there

/** Nothing is painted before the words are there: no text may flash in another language. */
async function show() {
  const late = new Promise((go) => setTimeout(go, FOR_THE_WORDS));
  await Promise.race([fetchLanguage(firstLanguage()), late]);
  createRoot(document.getElementById('app') as HTMLElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void show();
