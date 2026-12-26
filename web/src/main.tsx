import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app';
import { openPhone } from './db';
import './index.css';
import './update'; // opens without internet from now on

async function start() {
  if (import.meta.env.MODE === 'sample') {
    const { fillPhone } = await import('./sample');
    await fillPhone();
  }
  await openPhone();
}

void start();

createRoot(document.getElementById('app') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
