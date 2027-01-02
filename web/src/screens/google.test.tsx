/** To Google and back, on the phone's side. The server's side is in test_google.py. */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../app';
import * as phone from '../db';
import { screens as ml } from '../text/ml/screens';
import { leaveTo } from '../ui/leave';
import { address, open, own, tap } from './test-tools';

vi.mock('../ui/leave');
vi.mock('../db', { spy: true });

/** Google sends somebody back to here. */
const back = (problem = '') =>
  open({ pathname: '/google', search: problem && `?problem=${problem}` });

beforeEach(async () => {
  document.documentElement.dataset.google = 'on';
  sessionStorage.clear();
  vi.mocked(phone.isServerThere).mockResolvedValue(true);
  vi.mocked(phone.withGoogle).mockResolvedValue({ ok: true });
  await phone.openPhone();
});
afterEach(() => {
  delete document.documentElement.dataset.google;
});

describe('the button', () => {
  it('leaves for Google, in the language of the screens', async () => {
    await phone.saveMe({ language: 'ml' });
    open();
    await screen.findByRole('button', { name: ml.no_account }); // Google's is the same in every language
    await tap('Continue with Google');
    await waitFor(() =>
      expect(leaveTo).toHaveBeenCalledExactlyOnceWith('/api/auth/google/start?language=ml'),
    );
  });

  it('stays here when our server does not answer, and says so', async () => {
    vi.mocked(phone.isServerThere).mockResolvedValueOnce(false);
    open();
    await tap('Continue with Google');
    expect((await screen.findByRole('alert')).textContent).toMatch(/^There is no internet/);
    expect(leaveTo).not.toHaveBeenCalled();
    await tap('Continue with Google');
    await waitFor(() => expect(leaveTo).toHaveBeenCalledOnce());
  });

  it('can be pressed again when somebody comes back with the back key', async () => {
    open();
    await tap('Continue with Google');
    expect(await screen.findByRole('button', { name: 'One moment' })).toBeDefined();
    fireEvent(window, new Event('pageshow'));
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeDefined();
  });

  it('is there for an account that has no Google yet', async () => {
    const me = { ...(await phone.readMe()), is_guest: false, username: 'asha', has_google: false };
    vi.mocked(phone.useMe).mockReturnValue(me as ReturnType<typeof phone.useMe>);
    const without = open('/me');
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeDefined();
    without.unmount();
    vi.mocked(phone.useMe).mockReturnValue({ ...me, has_google: true } as never);
    open('/me');
    await screen.findByText('Signed in as asha');
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull();
    vi.mocked(phone.useMe).mockRestore();
  });
});

it('is free again when the browser has not left: an iPhone may open Google in a window of its own', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
  open('/sign-in');
  await tap('Continue with Google');
  await waitFor(() => expect(leaveTo).toHaveBeenCalled());
  expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  await tap('Continue with Google');
  await waitFor(() => expect(leaveTo).toHaveBeenCalledTimes(2));
  vi.useRealTimers();
});

describe('the way back', () => {
  /** Taps the button on this screen, and has left. */
  const from = async (place: string) => {
    const screen = open(place);
    await tap('Continue with Google');
    await waitFor(() => expect(leaveTo).toHaveBeenCalled());
    screen.unmount();
  };

  it('leads somebody new to the exercises, and somebody with a plan to Start', async () => {
    await from('/');
    const first = back();
    await waitFor(() => expect(address()).toBe('/exercises'));
    expect(phone.withGoogle).toHaveBeenCalledOnce();
    first.unmount();
    await own('Wrist curl');
    back();
    await waitFor(() => expect(address()).toBe('/'));
  });

  it('leads to where the button was, when that was in the middle of something', async () => {
    await from('/save');
    back();
    await waitFor(() => expect(address()).toBe('/save'));
  });

  it('is quiet when somebody has changed their mind', async () => {
    await from('/sign-in');
    back('cancelled');
    await waitFor(() => expect(address()).toBe('/sign-in'));
    expect(phone.withGoogle).not.toHaveBeenCalled();
  });

  it('after that, Back stays in the app: the page before is one of Google', async () => {
    sessionStorage.setItem('physiocoach-google-from', '/sign-in');
    history.pushState(null, '', '/page-of-google');
    history.pushState(null, '', '/google?problem=cancelled'); // here the browser loads the app anew
    const go = vi.spyOn(history, 'go').mockImplementation(() => {});
    render(<App />);
    await waitFor(() => expect(location.pathname).toBe('/sign-in'));
    await tap('Back');
    expect(go).not.toHaveBeenCalled();
    expect(location.pathname).toBe('/');
  });

  it('is the same after a second try that is broken off', async () => {
    await from('/sign-in');
    const refused = back('google_refused');
    await tap('Continue with Google');
    await waitFor(() => expect(leaveTo).toHaveBeenCalledTimes(2));
    refused.unmount();
    back('cancelled');
    await waitFor(() => expect(address()).toBe('/sign-in'));
  });

  it.each([
    ['google_refused', 'Signing in with Google did not work. Please try again.'],
    ['too_many', 'Too many tries. Please wait a few minutes.'],
  ])('says what went wrong at Google, and offers it again: %s', async (problem, words) => {
    back(problem);
    expect((await screen.findByRole('alert')).textContent).toBe(words);
    expect(phone.withGoogle).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeDefined();
    await tap('Go to Home', 'link');
    expect(address()).toBe('/');
  });

  it('says what went wrong at our server', async () => {
    vi.mocked(phone.withGoogle).mockResolvedValue({ ok: false, code: 'other_google' });
    back();
    expect(screen.queryByRole('link', { name: 'Go to Home' })).toBeNull(); // not before it has tried
    expect(await screen.findByText(/^This Google account cannot be added/)).toBeDefined();
    expect(screen.getByRole('link', { name: 'Go to Home' })).toBeDefined();
  });

  it('has a way out also when the phone is full', async () => {
    vi.mocked(phone.withGoogle).mockRejectedValue(new DOMException('no room'));
    back();
    expect(await screen.findByText('That did not work. Please try again.')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Go to Home' })).toBeDefined();
  });

  it('asks before changes of another person are dropped', async () => {
    vi.mocked(phone.withGoogle).mockResolvedValueOnce({ ok: false, code: 'others_waiting' });
    back();
    await tap('Continue and lose them');
    expect(phone.withGoogle).toHaveBeenLastCalledWith({ drop: true });
    await act(async () => {});
    await waitFor(() => expect(address()).toBe('/exercises'));
  });
});
