import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '../api/types';
import * as phone from '../db';
import { address, open, tap, type } from './test-tools';

/** What is different from a new guest on this phone. */
const changed = vi.hoisted((): { me: Partial<Me> } => ({ me: {} }));
vi.mock('../db', async (original) => {
  const real = await original<typeof phone>();
  return {
    ...real,
    useMe: () => {
      const me = real.useMe();
      return me && { ...me, ...changed.me };
    },
    signIn: vi.fn(),
    saveProgress: vi.fn(),
    startDemo: vi.fn(),
    withGoogle: vi.fn(),
  };
});
const google = vi.hoisted(() => ({ works: true }));
vi.mock('../ui/google-button', async () => {
  const { useEffect } = await import('react');
  type Props = { onCredential: (credential: string) => void; onMissing: () => void };
  return {
    HAS_GOOGLE: true,
    GoogleButton: ({ onCredential, onMissing }: Props) => {
      useEffect(() => {
        if (!google.works) onMissing();
      }, [onMissing]);
      return (
        <button type="button" onClick={() => onCredential('from-google')}>
          Continue with Google
        </button>
      );
    },
  };
});

const ACCOUNT = { username: 'asha', is_guest: false };

beforeEach(async () => {
  vi.clearAllMocks();
  changed.me = {};
  google.works = true;
  await phone.openPhone();
});

describe('signing in', () => {
  it('opens Workouts', async () => {
    vi.mocked(phone.signIn).mockResolvedValue({ ok: true });
    open('/sign-in');
    await type('Username', ' asha ');
    await type('Password', 'long enough');
    await tap('Sign in');
    expect(phone.signIn).toHaveBeenCalledWith('asha', 'long enough', {});
    await waitFor(() => expect(address()).toBe('/'));
  });

  it('says clearly that the password is wrong, and keeps what was typed', async () => {
    vi.mocked(phone.signIn).mockResolvedValue({ ok: false, code: 'wrong_sign_in' });
    open('/sign-in');
    await tap('Sign in');
    expect(screen.getByRole('alert').textContent).toBe('Type your username.');
    await type('Username', 'asha');
    await type('Password', 'wrong');
    await tap('Sign in');
    expect(
      await screen.findByText('The username or the password is wrong. Please check both.'),
    ).toBeDefined();
    expect(screen.getByLabelText<HTMLInputElement>('Password').value).toBe('wrong');
  });

  it('shows the password when asked', () => {
    open('/sign-in');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show password' }));
    expect(screen.getByLabelText<HTMLInputElement>('Password').type).toBe('text');
  });

  it('asks before changes of another person are dropped', async () => {
    vi.mocked(phone.withGoogle).mockResolvedValueOnce({ ok: false, code: 'others_waiting' });
    vi.mocked(phone.withGoogle).mockResolvedValueOnce({ ok: true });
    open('/sign-in');
    await tap('Continue with Google');
    await tap('Continue, drop them');
    expect(phone.withGoogle).toHaveBeenLastCalledWith('from-google', { drop: true });
    await waitFor(() => expect(address()).toBe('/'));
  });

  it('works by password when Google cannot be reached', async () => {
    google.works = false;
    open('/sign-in');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull(),
    );
    expect(screen.getByLabelText('Username')).toBeDefined();
  });
});

describe('saving my progress', () => {
  it('says that all is safe as soon as the guest is an account', async () => {
    vi.mocked(phone.saveProgress).mockImplementation(async () => {
      changed.me = ACCOUNT;
      await phone.saveMe({ name: 'Asha' }); // so that the screens read it again
      return { ok: true };
    });
    open('/save');
    await type('Username', 'asha');
    await type('Password', 'short');
    await tap('Save my progress');
    expect(screen.getByRole('alert').textContent).toMatch(/too easy/);
    await type('Password', 'long enough');
    await tap('Save my progress');
    expect(await screen.findByRole('heading', { name: 'Your progress is safe' })).toBeDefined();
    expect(phone.saveProgress).toHaveBeenCalledOnce();
  });

  it('tells an iPhone how to put the app on the home screen', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; …) Safari');
    changed.me = ACCOUNT;
    open('/save');
    expect(await screen.findByText(/Add to Home Screen/)).toBeDefined();
  });

  it('says that a username is taken', async () => {
    vi.mocked(phone.saveProgress).mockResolvedValue({ ok: false, code: 'username_taken' });
    open('/save');
    await type('Username', 'asha');
    await type('Password', 'long enough');
    await tap('Save my progress');
    expect(await screen.findByText(/This username is taken/)).toBeDefined();
  });
});

describe('the demo', () => {
  it('opens by itself', async () => {
    vi.mocked(phone.startDemo).mockResolvedValue({ ok: true });
    open('/demo');
    await waitFor(() => expect(address()).toBe('/'));
    expect(phone.startDemo).toHaveBeenCalledOnce();
  });

  it('changes nothing on a phone that is in use', async () => {
    changed.me = ACCOUNT;
    open('/demo');
    expect(await screen.findByText(/This phone is in use already/)).toBeDefined();
    expect(phone.startDemo).not.toHaveBeenCalled();
  });

  it('says what went wrong, not always the internet', async () => {
    vi.mocked(phone.startDemo).mockResolvedValue({ ok: false, code: 'too_many' });
    open('/demo');
    expect(await screen.findByText('Too many tries. Please wait a few minutes.')).toBeDefined();
  });

  it('can be tried again', async () => {
    vi.mocked(phone.startDemo).mockResolvedValueOnce({ ok: false, code: 'no_internet' });
    vi.mocked(phone.startDemo).mockResolvedValueOnce({ ok: true });
    open('/demo');
    await tap('Try again');
    await waitFor(() => expect(address()).toBe('/'));
  });
});
