import { readFileSync } from 'node:fs';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'physiocoach-theme';
/** How the phone is set. */
let phone: { light: boolean; tell: () => void };

/** The app is opened: it finds out by itself how it has to look. */
async function openApp() {
  vi.resetModules();
  return import('./theme');
}
const look = () => document.documentElement.dataset.theme;
/** The colour of the phone's own bars above and below the app. */
const bars = () => document.querySelector('meta[name=theme-color]')?.getAttribute('content');

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  document.head.innerHTML = '<meta name="theme-color" content="" />';
  phone = { light: false, tell: () => {} };
  vi.stubGlobal('matchMedia', (question: string) => ({
    get matches() {
      return question === '(prefers-color-scheme: light)' && phone.light;
    },
    addEventListener: (_: string, run: () => void) => {
      phone.tell = run;
    },
  }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.head.innerHTML = '';
});

/** Somebody changes it in the settings of the phone, or the evening comes. */
function phoneBecomes(light: boolean) {
  phone.light = light;
  phone.tell();
}

describe('the look', () => {
  it('is dark at first, also on a light phone', async () => {
    phone.light = true;
    await openApp();
    expect(look()).toBe('dark');
    phoneBecomes(false);
    phoneBecomes(true);
    expect(look()).toBe('dark');
  });

  it('is light when somebody wants that, and still is the next time', async () => {
    const { chooseTheme } = await openApp();
    chooseTheme('light');
    expect(look()).toBe('light');
    delete document.documentElement.dataset.theme;
    await openApp();
    expect(look()).toBe('light');
    phoneBecomes(false);
    expect(look()).toBe('light');
  });

  it('can follow the phone, and does so while the app is open', async () => {
    const { chooseTheme } = await openApp();
    chooseTheme('auto');
    expect(look()).toBe('dark');
    phoneBecomes(true);
    expect(look()).toBe('light');
    await openApp();
    expect(look()).toBe('light');
    phoneBecomes(false);
    expect(look()).toBe('dark');
  });

  it('is dark again after "Dark", whatever the phone says', async () => {
    localStorage.setItem(KEY, 'light');
    const { chooseTheme } = await openApp();
    chooseTheme('dark');
    phoneBecomes(true);
    expect(look()).toBe('dark');
    await openApp();
    expect(look()).toBe('dark');
  });

  it('is dark when what was kept makes no sense', async () => {
    localStorage.setItem(KEY, 'purple');
    const { useTheme } = await openApp();
    expect(look()).toBe('dark');
    expect(renderHook(useTheme).result.current).toBe('dark');
  });

  it('can be chosen in a browser that keeps nothing', async () => {
    const closed = () => {
      throw new DOMException('denied', 'SecurityError');
    };
    vi.stubGlobal('localStorage', { getItem: closed, setItem: closed, clear() {} });
    const { chooseTheme } = await openApp();
    expect(look()).toBe('dark');
    chooseTheme('light');
    expect(look()).toBe('light');
  });

  it('tells the screens', async () => {
    const { chooseTheme, useTheme } = await openApp();
    const { result } = renderHook(useTheme);
    expect(result.current).toBe('dark');
    act(() => chooseTheme('auto'));
    expect(result.current).toBe('auto');
  });
});

it('gives the bars of the phone the colour of the page', async () => {
  const [dark, light] = readFileSync('src/index.css', 'utf8').match(
    /(?<=--color-ground: )#[0-9a-f]{6}/g,
  ) as [string, string];
  const { chooseTheme } = await openApp();
  expect(bars()).toBe(dark);
  chooseTheme('light');
  expect(bars()).toBe(light);
  expect(light).not.toBe(dark);
});
