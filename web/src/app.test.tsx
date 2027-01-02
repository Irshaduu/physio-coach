import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app';
import { useVoice } from './coach';
import { addReady, goOnAsGuest, openPhone, readList, readMe, saveMe } from './db';
import { answers, putSetting } from './db/schema';
import { address, backKey, open, own, ready, tap, type } from './screens/test-tools';
import { fetchLanguage } from './text';
import { screens as ml } from './text/ml/screens';

vi.mock('./coach', { spy: true });

const chin = ready('chin-tuck');

describe('every address', () => {
  it.each([
    ['/', 'Your home exercise guide'],
    ['/exercises', 'Exercises'],
    [`/exercises/${chin.id}`, chin.name],
    ['/exercises/some-id', 'Exercises'],
    ['/new', 'My own exercise'],
    ['/workouts/some-id', 'Change my exercise'],
    ['/plan', 'Your home exercise guide'], // there is no plan yet
    ['/go', 'Your home exercise guide'], // no session is running
    ['/done', 'Good work'],
    ['/progress', 'My progress'],
    ['/me', 'Me'],
    ['/save', 'Make an account'],
    ['/sign-in', 'Sign in'],
    ['/google', 'Sign in'],
    ['/privacy', 'Privacy'],
    ['/demo', 'Demo'],
    ['/ready', 'Your home exercise guide'], // of the first version
    ['/somewhere/else', 'Your home exercise guide'],
  ])('%s opens "%s"', async (address, title) => {
    open(address);
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeDefined();
  });
});

it('the page about privacy does not lead out of the app, to whoever made it', async () => {
  open('/privacy');
  expect(await screen.findByText(/on our server in Singapore/)).toBeDefined();
  expect(document.querySelectorAll('a[href^="http"]')).toHaveLength(0);
  expect(document.body.textContent).not.toMatch(/github/i);
});

describe('the four places', () => {
  it('are one tap away, and say which one is open', async () => {
    await openPhone();
    await own('Wrist curl');
    open();
    const places = within(await screen.findByRole('navigation'));
    const here = () => places.getByRole('link', { current: 'page' }).textContent;
    const names = places.getAllByRole('link').map((place) => place.textContent);
    expect(names).toEqual(['Home', 'Exercises', 'Progress', 'Me']);
    // Jessie stands beside them and is no place. Nothing else is in the bar.
    const others = places.getAllByRole('button').map((each) => each.textContent);
    expect(others).toEqual(['Jessie here']);
    expect(here()).toBe('Home');
    for (const [place, title] of [
      ['Exercises', 'Exercises'],
      ['Progress', 'My progress'],
      ['Me', 'Me'],
    ] as const) {
      fireEvent.click(places.getByRole('link', { name: place }));
      expect(await screen.findByRole('heading', { level: 1, name: title })).toBeDefined();
      expect(here()).toBe(place);
    }
  });

  it('speak the user’s language', async () => {
    await openPhone();
    await saveMe({ language: 'ml' });
    open();
    await own('Wrist curl');
    expect(await screen.findByRole('link', { name: ml.tab_exercises })).toBeDefined();
  });

  it('come without drawing the screen a second time', async () => {
    await openPhone();
    await own('Wrist curl');
    open();
    const start = await screen.findByRole('button', { name: 'Start' });
    await screen.findByRole('navigation');
    expect(start.isConnected).toBe(true);
  });

  it('are not there on the first page of all: there is nothing in them yet', async () => {
    await openPhone();
    open();
    await screen.findByRole('button', { name: 'Start without an account' });
    expect(screen.queryByRole('navigation')).toBeNull();
  });
});

it('every screen opens at its top, and on the way back where somebody was', async () => {
  const page = document.documentElement;
  const title = (name: string) => screen.findByRole('heading', { level: 1, name });
  await openPhone();
  open('/exercises?part=neck');
  await title('Exercises');
  page.scrollTop = 700;
  await tap(new RegExp(`^${chin.name}`), 'link');
  await title(chin.name);
  expect(page.scrollTop).toBe(0);
  page.scrollTop = 200;
  await tap('Back');
  await title('Exercises');
  expect(page.scrollTop).toBe(700);

  fireEvent.click(screen.getByRole('button', { name: 'All' })); // another part is another list
  await waitFor(() => expect(page.scrollTop).toBe(0));
  page.scrollTop = 300;
  await tap('Me', 'link');
  await title('Me');
  expect(page.scrollTop).toBe(0);
  await tap('Exercises', 'link');
  await title('Exercises');
  expect(page.scrollTop).toBe(0);
});

describe("Jessie's card", () => {
  it('is all in one language, also when a part of it hears first that another one was chosen', async () => {
    await openPhone();
    await fetchLanguage('id');
    open('/progress');
    fireEvent.click(await screen.findByRole('button', { name: 'Jessie here' }));
    const field = await screen.findByLabelText('Your question');
    answers.set('me', { ...(await readMe()), language: 'id' });
    fireEvent.change(field, { target: { value: 'no sound' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
    expect(await screen.findByRole('heading', { name: 'I hear nothing' })).toBeDefined();
  });
});

describe('shaky hands', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['performance'] }));
  afterEach(() => vi.useRealTimers());

  it('press nothing on the next screen with a second tap at the same place', async () => {
    await openPhone();
    open('/progress');
    const click = async (name: string, clientX: number, detail = 1) =>
      fireEvent.click(await screen.findByRole('link', { name }), { clientX, clientY: 700, detail });
    await goOnAsGuest();
    await click('Go to Home', 100);
    expect(address()).toBe('/');
    await click('Choose my exercises', 120, 2);
    expect(address()).toBe('/');
    await click('Exercises', 300); // another place works at once
    expect(address()).toBe('/exercises');
    vi.advanceTimersByTime(1001);
    await click('Me', 300); // and the same place a second later
    expect(address()).toBe('/me');
  });

  /** A tap at one and the same place, whatever is there now. */
  const tapAt = (element: Element | null, detail = 1) =>
    fireEvent.click(element as Element, { clientX: 100, clientY: 300, detail });
  const chance = () => act(() => new Promise((done) => setTimeout(done, 50)));

  it('take nothing back with a second tap on what is on or off', async () => {
    await openPhone();
    open('/exercises?part=neck');
    const [button] = await screen.findAllByRole('button', { name: /^Add to my plan: / });
    const isOn = () => button?.getAttribute('aria-pressed');
    tapAt(button as Element);
    await waitFor(() => expect(isOn()).toBe('true'));
    tapAt(button as Element, 2);
    await chance();
    expect(isOn()).toBe('true');
    vi.advanceTimersByTime(501);
    tapAt(button as Element); // half a second later somebody means it
    await waitFor(() => expect(isOn()).toBe('false'));
  });

  it('press nothing that has come to the place of the first button', async () => {
    await openPhone();
    await addReady([chin.id]);
    open(`/exercises/${chin.id}`);
    tapAt(await screen.findByRole('button', { name: 'Take out of my plan' }));
    const add = await screen.findByRole('button', { name: 'Add to my plan' });
    tapAt(add, 2);
    await chance();
    expect(await readList()).toEqual([]);
    vi.advanceTimersByTime(501);
    tapAt(add);
    await waitFor(async () => expect(await readList()).toHaveLength(1));
  });

  it('open a page once and leave it once, also when the next one takes a moment', async () => {
    /** Both taps come before the app has shown anything. */
    const twiceAt = (element: Element) =>
      act(() => {
        for (const detail of [1, 2]) {
          const at = { clientX: 100, clientY: 300, detail, bubbles: true, cancelable: true };
          element.dispatchEvent(new MouseEvent('click', at));
        }
      });
    const plan = () => screen.findByRole('link', { name: 'My plan' });
    await openPhone();
    await addReady([chin.id]);
    open('/me');
    await tap('Home', 'link');
    twiceAt(await plan());
    expect(address()).toBe('/plan');
    backKey();
    expect(address()).toBe('/');
    vi.advanceTimersByTime(1001);
    twiceAt(await plan());
    vi.advanceTimersByTime(1001);
    twiceAt(await screen.findByRole('button', { name: 'OK' }));
    expect(address()).toBe('/');
  });

  it('go back only one page, also with two ways back at once', async () => {
    await openPhone();
    await addReady([chin.id]);
    open('/me');
    await tap('Home', 'link');
    await tap('My plan', 'link');
    const both = ['Back', 'OK'].map((name) => screen.getByRole('button', { name }));
    act(() => {
      for (const each of both) each.click(); // before the app has shown anything
    });
    expect(address()).toBe('/');
  });

  it('press again half a second after the last tap that did something, however fast they go on', async () => {
    await openPhone();
    open('/exercises?part=neck');
    const [button] = await screen.findAllByRole('button', { name: /^Add to my plan: / });
    const isOn = () => button?.getAttribute('aria-pressed');
    tapAt(button as Element);
    await waitFor(() => expect(isOn()).toBe('true'));
    vi.advanceTimersByTime(300);
    tapAt(button as Element, 2); // thrown away, and it does not count from here
    vi.advanceTimersByTime(300);
    tapAt(button as Element, 3);
    await waitFor(() => expect(isOn()).toBe('false'));
  });

  it('may still be quick on a button that goes on doing the same', async () => {
    await openPhone();
    open(`/exercises/${chin.id}`);
    const more = await screen.findByRole('button', { name: 'Times: more' });
    const times = screen.getByLabelText<HTMLInputElement>('Times');
    const before = Number(times.value);
    for (const detail of [1, 2, 3]) tapAt(more, detail);
    await waitFor(() => expect(times.value).toBe(String(before + 3)));
  });

  it('turn a switch only once', async () => {
    await openPhone();
    open('/new');
    const both = await screen.findByRole<HTMLInputElement>('switch', { name: /^Both sides/ });
    tapAt(both.closest('label'));
    expect(both.checked).toBe(true);
    tapAt(both.closest('label'), 2);
    expect(both.checked).toBe(true);
    vi.advanceTimersByTime(501);
    tapAt(both.closest('label'));
    expect(both.checked).toBe(false);
  });
});

describe('when the server asks for the password again', () => {
  beforeEach(async () => {
    window.history.replaceState(null, '', '/new');
    await openPhone();
  });
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('opens Sign in once, but never over a half-filled form', async () => {
    render(<App />);
    await type('Name', 'Wrist curl');
    await act(() => putSetting('signed_out', true));
    await act(() => new Promise((done) => setTimeout(done, 50))); // it had its chance
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Wrist curl');

    await tap('Create');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined();
    await tap('Back');
    expect(await screen.findByRole('link', { name: /^Wrist curl/ })).toBeDefined();
    await tap('Me', 'link');
    expect(await screen.findByLabelText('My name')).toBeDefined();
  });

  it.each(['/sign-in', '/google'])(
    'does not ask again who is signing in already, at %s',
    async (at) => {
      await own('Wrist curl');
      window.history.replaceState(null, '', at);
      render(<App />);
      const signIn = await screen.findByRole('heading', { name: 'Sign in' });
      // The server says it in the middle of signing in, and that it is over is heard a moment too late.
      await act(() => putSetting('signed_out', true));
      await act(() => new Promise((done) => setTimeout(done, 50)));
      await tap(at === '/google' ? 'Go to Home' : 'Back', at === '/google' ? 'link' : 'button');
      expect(await screen.findByRole('button', { name: 'Start' })).toBeDefined();
      await act(() => new Promise((done) => setTimeout(done, 50))); // it had its chance
      expect(signIn.isConnected).toBe(false);
      expect(window.location.pathname).toBe('/');
    },
  );
});

it('there is a way on, and no empty page, also when something beside the screens breaks', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await openPhone();
  vi.mocked(useVoice).mockImplementation(() => {
    throw new Error('a mistake in the app');
  });
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeDefined();
  vi.mocked(useVoice).mockReset();
});

it('says which language the page has', async () => {
  await openPhone();
  render(<App />);
  await act(() => saveMe({ language: 'ml' }));
  await waitFor(() => expect(document.documentElement.lang).toBe('ml'));
});
