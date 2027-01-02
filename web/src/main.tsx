import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app';
import { openPhone, startSync } from './db';
import { firstLanguage, openIn, saveTapped } from './text';
import { Broken } from './ui/mishap';
import './index.css';
import './theme'; // dark or light, before anything is painted
import './update'; // opens without internet from now on

/** False: the phone is full, or its browser lets the app keep nothing. Every page would stay empty. */
async function start(): Promise<boolean> {
  if (import.meta.env.MODE === 'sample') {
    const { fillPhone } = await import('./sample');
    await fillPhone();
  }
  try {
    await openPhone().catch(openPhone); // a phone that was asleep may need a second try
  } catch {
    return false;
  }
  await saveTapped();
  startSync();
  return true;
}

const FOR_THE_WORDS = 8000; // then the app opens in English, and changes when they are there

/** Nothing is painted before the words are there: no text may flash in another language. */
async function show(isOpen: Promise<boolean>) {
  const late = new Promise((go) => setTimeout(go, FOR_THE_WORDS));
  await Promise.race([openIn(firstLanguage()), late]);
  const page = createRoot(document.getElementById('app') as HTMLElement);
  page.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  if (!(await isOpen)) page.render(<Broken more="save_failed" button="try_again" />);
}

void show(start());
