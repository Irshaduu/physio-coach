/** The first page of all: how somebody wants to go on. */
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addReady, openPhone, saveMe } from '../db';
import { screens as ml } from '../text/ml/screens';
import { address, open, own, ready, tap } from './test-tools';

const TITLE = 'Your home exercise guide';
const google = (is: 'on' | null) => {
  if (is) document.documentElement.dataset.google = is;
  else delete document.documentElement.dataset.google;
};

beforeEach(openPhone);
afterEach(() => {
  google(null);
  vi.useRealTimers();
});

it('says what the app does, and nobody has to sign up', async () => {
  open();
  expect(await screen.findByRole('heading', { level: 1, name: TITLE })).toBeDefined();
  await tap('Start without an account');
  expect(address()).toBe('/exercises');
});

it.each([
  ['Sign in', '/sign-in'],
  ['Privacy', '/privacy'],
])('"%s" opens %s', async (name, place) => {
  open();
  await tap(name, 'link');
  expect(address()).toBe(place);
});

describe('Google', () => {
  const button = () => screen.queryByRole('button', { name: 'Continue with Google' });

  it('is offered first when the server has its keys', async () => {
    google('on');
    open();
    await screen.findByRole('heading', { name: TITLE });
    const [first, second] = [button(), screen.getByRole('button', { name: /^Start without/ })];
    expect(first?.compareDocumentPosition(second)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('is not there without its keys', async () => {
    open();
    await screen.findByRole('heading', { name: TITLE });
    expect(button()).toBeNull();
  });

  const ANDROID = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
  const APPLE =
    '(iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
  it.each([
    ['Chrome', `Mozilla/5.0 (Linux; Android 10; K) ${ANDROID}`, true],
    ['Safari', `Mozilla/5.0 ${APPLE} Version/18.1 Mobile/15E148 Safari/604.1`, true],
    ['Chrome on an iPhone', `Mozilla/5.0 ${APPLE} CriOS/131.0 Mobile/15E148 Safari/604.1`, true],
    ['Instagram on Android', `Mozilla/5.0 (Linux; Android 14; SM-S911B; wv) ${ANDROID}`, false],
    ['Instagram on an iPhone', `Mozilla/5.0 ${APPLE} Mobile/22B83 Instagram 360.0.0.30`, false],
    ['Facebook on an iPhone', `Mozilla/5.0 ${APPLE} Mobile/22B83 [FBAN/FBIOS;FBAV/490.0]`, false],
    ['another app on an iPhone', `Mozilla/5.0 ${APPLE} Mobile/22B83`, false],
  ])(
    'signs in only in a real browser, and shows an error page inside other apps: %s',
    async (_, agent, is) => {
      google('on');
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(agent);
      open();
      await screen.findByRole('button', { name: /^Start without/ });
      expect(!!button()).toBe(is);
    },
  );

  it('is offered on the home screen of an iPhone, which does not call itself Safari', async () => {
    google('on');
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(`Mozilla/5.0 ${APPLE} Mobile/22B83`);
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
    open();
    await screen.findByRole('button', { name: /^Start without/ });
    expect(button()).not.toBeNull();
    Reflect.deleteProperty(navigator, 'standalone');
  });

  it('comes and goes with the internet', async () => {
    google('on');
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    open();
    await screen.findByRole('heading', { name: TITLE });
    expect(button()).toBeNull();
    online.mockReturnValue(true);
    act(() => void window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(button()).not.toBeNull());
    online.mockReturnValue(false);
    act(() => void window.dispatchEvent(new Event('offline')));
    await waitFor(() => expect(button()).toBeNull());
    expect(screen.getByRole('button', { name: 'Start without an account' })).toBeDefined();
  });
});

describe('it is there', () => {
  it('only until somebody has chosen, also when the plan stays empty', async () => {
    const first = open();
    await tap('Start without an account');
    first.unmount();
    open();
    expect(
      await screen.findByRole('heading', { name: 'Choose your first exercises' }),
    ).toBeDefined();
    await tap('Choose my exercises', 'link');
    expect(address()).toBe('/exercises');
  });

  it('not for somebody who has a plan already', async () => {
    await addReady([ready('chin-tuck').id]);
    open();
    expect(await screen.findByRole('button', { name: 'Start' })).toBeDefined();
    expect(screen.queryByRole('heading', { name: TITLE })).toBeNull();
  });

  it('not while the plan is still being read', async () => {
    await own('Wrist curl');
    open();
    expect(screen.queryByRole('heading')).toBeNull();
    expect(await screen.findByRole('heading', { name: 'Wrist curl' })).toBeDefined();
    expect(screen.queryByRole('heading', { name: TITLE })).toBeNull();
  });
});

it('changes the language at once', async () => {
  open();
  await tap('മലയാളം');
  expect(await screen.findByRole('button', { name: ml.no_account })).toBeDefined();
  await act(() => saveMe({ language: 'en' }));
  expect(await screen.findByRole('button', { name: 'Start without an account' })).toBeDefined();
});

it('Jessie greets, and then counts as in a real session: up, down, and not for ever', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
  open();
  /** The word below the coach, and the number beside it. */
  const now = () => {
    const word = screen.getByText(/^(Hold|Relax)$/);
    return `${word.textContent} ${word.parentElement?.textContent?.match(/\d+/)?.[0]}`;
  };
  const second = () => act(() => vi.advanceTimersByTimeAsync(1000));
  await screen.findByText("Hi, I'm Jessie!");
  expect(screen.queryByText(/^(Hold|Relax)$/)).toBeNull();
  for (let wait = 0; wait < 8 && !screen.queryByText('Hold'); wait++) await second();
  expect(screen.queryByText("Hi, I'm Jessie!")).toBeNull();
  const heard = [now()];
  while (heard.length < 9) {
    await second();
    heard.push(now());
  }
  expect(heard).toEqual([
    ...['Hold 1', 'Hold 2', 'Hold 3', 'Hold 4', 'Hold 5'],
    ...['Relax 3', 'Relax 2', 'Relax 1', 'Hold 1'],
  ]);
  for (let more = 0; more < 40; more++) await second();
  const last = now();
  await second();
  await second();
  expect(now()).toBe(last);
});
