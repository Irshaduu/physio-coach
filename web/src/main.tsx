import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app';
import { openPhone, startSync } from './db';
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

createRoot(document.getElementById('app') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
