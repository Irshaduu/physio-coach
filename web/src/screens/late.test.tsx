/** An answer that comes when somebody has gone on already leads nobody away from what they do. */
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as phone from '../db';
import { leaveTo } from '../ui/leave';
import { shrinkPhoto } from '../ui/shrink-photo';
import { address, open, own, tap, type } from './test-tools';

vi.mock('../ui/leave');
vi.mock('../ui/shrink-photo');
vi.mock('../db', { spy: true });

/** Something that takes as long as the test wants. */
function slow<T>() {
  let end = (_: T) => {};
  const answer = new Promise<T>((done) => {
    end = done;
  });
  return { answer, come: (value: T) => act(async () => end(value)) };
}
const PICTURE = new File(['big'], 'photo.jpg', { type: 'image/jpeg' });
const choose = async () =>
  fireEvent.change(await screen.findByLabelText('Choose a photo'), {
    target: { files: [PICTURE] },
  });

beforeEach(async () => {
  vi.mocked(leaveTo).mockClear();
  document.documentElement.dataset.google = 'on';
  await phone.openPhone();
});
afterEach(() => {
  delete document.documentElement.dataset.google;
});

describe('Google, while our server wakes up', () => {
  it('is not opened any more when somebody has started without an account', async () => {
    const server = slow<boolean>();
    vi.mocked(phone.isServerThere).mockReturnValueOnce(server.answer);
    open();
    await tap('Continue with Google');
    await screen.findByRole('button', { name: 'One moment' });
    await tap('Start without an account'); // it takes too long
    await waitFor(() => expect(address()).toBe('/exercises'));
    await server.come(true);
    expect(leaveTo).not.toHaveBeenCalled();
  });
});

describe('the server, while somebody has begun to exercise', () => {
  const exercise = async () => {
    await tap('Back');
    await tap('Home', 'link');
    await tap('Start');
    await screen.findByRole('button', { name: 'Pause' });
  };
  beforeEach(async () => {
    await phone.goOnAsGuest();
    await own('Wrist curl');
  });

  it('does not stop the session because they are signed in now', async () => {
    const server = slow<phone.Outcome>();
    vi.mocked(phone.signIn).mockReturnValueOnce(server.answer);
    open('/me');
    await tap('I have an account', 'link');
    await type('Username', 'asha');
    await type('Password', 'right');
    await tap('Sign in');
    await exercise();
    await server.come({ ok: true });
    expect(address()).toBe('/go');
  });
});

describe('a photo that takes long to get ready', () => {
  it.each([
    ['Create', '/exercises', 'Make my own exercise'],
    ['Save', '/', /^Wrist curl/],
  ])('%s, and then Back: somebody stays where they are', async (save, from, link) => {
    const photo = slow<Blob>();
    vi.mocked(shrinkPhoto).mockReturnValueOnce(photo.answer);
    await phone.goOnAsGuest();
    await own('Wrist curl');
    open('/me');
    await tap(from === '/' ? 'Home' : 'Exercises', 'link');
    await tap(link, 'link');
    await type('Name', 'Neck turn');
    await choose();
    await tap(save);
    await tap('Back');
    await waitFor(() => expect(address()).toBe(from));
    vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 3000); // it may lead on again
    await photo.come(new Blob(['small'], { type: 'image/jpeg' }));
    await waitFor(async () =>
      expect((await phone.readList()).map(({ workout }) => workout.name)).toContain('Neck turn'),
    );
    await act(() => new Promise((done) => setTimeout(done, 50)));
    expect(address()).toBe(from);
  });
});
