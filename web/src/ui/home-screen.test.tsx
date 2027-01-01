import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as phone from '../db';
import { open, own, session, tap } from '../screens/test-tools';

vi.mock('../figure/living', () => import('../screens/test-figure'));

const iphone = (version: string, os = version, end = ' Safari/604.1') =>
  `Mozilla/5.0 (iPhone; CPU iPhone OS ${os.replace('.', '_')} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${version} Mobile/15E148${end}`;
const NEW = iphone('26.0', '18.6'); // since 26 the version of the phone itself stands still
const be = (userAgent: string) =>
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
const offered = () => screen.queryByRole('button', { name: /^(Install app|Add to iP)/ });
const seen = async () => {
  open('/me');
  await screen.findByLabelText('My name');
  return offered()?.textContent;
};

beforeEach(phone.openPhone);
afterEach(() => vi.restoreAllMocks());

describe('the button on an iPhone', () => {
  it.each([
    ['is there for a guest, whose plan comes along', NEW, 'Add to iPhone'],
    ['is there in the first version that takes the plan along', iphone('17.2'), 'Add to iPhone'],
    ['is not there where a guest would begin with nothing', iphone('17.1'), undefined],
    [
      'is not there inside another app, which has no way to do it',
      iphone('26.0', '18.6', ''),
      undefined,
    ],
  ])('%s', async (_, userAgent, name) => {
    be(userAgent);
    expect(await seen()).toBe(name);
  });

  it('is there with an account on an older one, and says to sign in', async () => {
    be(iphone('16.6'));
    await phone.saveMe({ is_guest: false } as Parameters<typeof phone.saveMe>[0]);
    open('/me');
    await tap('Add to iPhone');
    expect(await screen.findByText(/Sign in there once/)).toBeDefined();
    expect(screen.getByText('Tap "Share" in the bar of the browser.')).toBeDefined();
  });

  it('opens a card, in which Jessie shows how it is done', async () => {
    be(NEW);
    open('/me');
    await tap('Add to iPhone');
    const card = screen.getByRole('dialog', { name: 'Add to iPhone' });
    expect(await within(card).findByText('Take me with you!')).toBeDefined();
    expect(
      within(card)
        .getAllByRole('listitem')
        .map((each) => each.textContent),
    ).toEqual([
      'Tap the three dots, then "Share".',
      'Scroll down to "Add to Home Screen".',
      'Tap "Add". That is all!',
    ]);
    await tap('Close');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('the button where the browser can ask', () => {
  const allow = () => {
    const prompt = vi.fn(async () => {});
    act(() => {
      window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt }));
    });
    return prompt;
  };

  it('asks with one tap, and is gone', async () => {
    const prompt = allow();
    open('/me');
    await tap('Install app');
    expect(prompt).toHaveBeenCalledOnce();
    expect(offered()).toBeNull();
  });

  it('stands on Home in the place of the greeting, until somebody knows the app', async () => {
    allow();
    await own('Wrist curl');
    const shown = open();
    expect(await screen.findByRole('button', { name: 'Install app' })).toBeDefined();
    expect(screen.queryByText(/^Good /)).toBeNull();
    shown.unmount();
    for (const daysAgo of [1, 2, 3]) await session(daysAgo, 20);
    open();
    expect(await screen.findByText(/^Good /)).toBeDefined();
    expect(offered()).toBeNull();
    act(() => void window.dispatchEvent(new Event('appinstalled')));
  });
});

it('nobody is asked where it cannot be done', async () => {
  expect(await seen()).toBeUndefined();
});
