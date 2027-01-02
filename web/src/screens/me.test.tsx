import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '../api/types';
import * as phone from '../db';
import { screens as ml } from '../text/ml/screens';
import { updateNow, useUpdateWaiting } from '../update';
import { address, open, tap, type } from './test-tools';

vi.mock('../update');
/** What is different from a new guest on this phone. */
const changed = vi.hoisted((): { me: Partial<Me>; problems: phone.SendingProblem[] } => ({
  me: {},
  problems: [],
}));
vi.mock('../db', async (original) => {
  const real = await original<typeof phone>();
  return {
    ...real,
    useMe: () => {
      const me = real.useMe();
      return me && { ...me, ...changed.me };
    },
    useSending: () => ({ waiting: real.useSending().waiting, problems: changed.problems }),
    signOut: vi.fn(),
    deleteAccount: vi.fn(),
    leaveDemo: vi.fn(),
    dismissProblem: vi.fn(),
  };
});

const has = (name: string) =>
  !!(screen.queryByRole('button', { name }) ?? screen.queryByRole('link', { name }));

beforeEach(async () => {
  vi.clearAllMocks();
  changed.me = {};
  changed.problems = [];
  vi.mocked(useUpdateWaiting).mockReturnValue(false);
  await phone.openPhone();
});

describe('who sees what', () => {
  const ALL = [
    'Make an account',
    'I have an account',
    'Delete everything',
    'Sign out',
    'Delete my account',
    'Leave the demo',
  ];
  it.each([
    ['a guest', {}, ALL.slice(0, 3)],
    ['an account', { is_guest: false, username: 'asha' }, ALL.slice(3, 5)],
    ['the demo', { is_guest: false, is_demo: true, username: 'demo-1' }, ALL.slice(5)],
  ])('%s', async (_, change, expected) => {
    changed.me = change;
    open('/me');
    await screen.findByLabelText('My name');
    expect(ALL.filter(has)).toEqual(expected);
    expect(has('Update now')).toBe(false);
  });
});

it.each([
  ['asha', 'Signed in as asha'],
  [null, 'Signed in with Google'],
])('an account named %s reads "%s"', async (username, words) => {
  changed.me = { is_guest: false, username };
  open('/me');
  expect(await screen.findByText(words)).toBeDefined();
});

describe('my choices', () => {
  /** What is chosen of a few. */
  const chosen = (label: string) =>
    within(screen.getByRole('group', { name: label })).getByRole<HTMLInputElement>('radio', {
      checked: true,
    }).parentElement?.textContent;

  it('save themselves', async () => {
    open('/me');
    await tap('3', 'radio');
    await tap('60 s', 'radio');
    await waitFor(async () => expect(await phone.readMe()).toMatchObject({ daily_goal: 3 }));
    await waitFor(async () => expect(await phone.readSettings()).toEqual({ break_seconds: 60 }));
    await waitFor(() => expect(chosen('Rest between two exercises')).toBe('60 s'));
  });

  it('begin with what suits most people', async () => {
    open('/me');
    await screen.findByLabelText('My name');
    const labels = ['Sessions a day', 'Rest between two exercises', 'Look'];
    expect(labels.map(chosen)).toEqual(['1', '30 s', 'Dark']);
  });

  it('the look changes at once', async () => {
    open('/me');
    await tap('Light', 'radio');
    expect(document.documentElement.dataset.theme).toBe('light');
    await waitFor(() => expect(chosen('Look')).toBe('Light'));
    await tap('Dark', 'radio');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('a name is saved when the field is left, or the screen', async () => {
    const first = open('/me');
    const field = await screen.findByLabelText('My name');
    await type('My name', 'Asha ');
    fireEvent.blur(field);
    await waitFor(async () => expect(await phone.readMe()).toMatchObject({ name: 'Asha' }));
    await type('My name', 'Asha K');
    first.unmount();
    await waitFor(async () => expect(await phone.readMe()).toMatchObject({ name: 'Asha K' }));
  });

  it('a name is saved at once when the app goes to the back', async () => {
    open('/me');
    await type('My name', 'Asha');
    fireEvent(document, new Event('visibilitychange'));
    await waitFor(async () => expect(await phone.readMe()).toMatchObject({ name: 'Asha' }), {
      timeout: 300, // less than the pause in typing
    });
  });

  it('the language changes every text at once', async () => {
    open('/me');
    await screen.findByLabelText('My name');
    await tap('Language: English');
    await tap('മലയാളം');
    expect(await screen.findByRole('heading', { name: ml.title_me })).toBeDefined();
    await phone.saveMe({ language: 'en' });
    expect(await screen.findByRole('heading', { name: 'Me' })).toBeDefined();
  });
});

describe('news', () => {
  it('a new version waits for a tap', async () => {
    vi.mocked(useUpdateWaiting).mockReturnValue(true);
    open('/me');
    await tap('Update now');
    expect(updateNow).toHaveBeenCalledOnce();
  });

  it('shows what was refused, until it was read', async () => {
    changed.problems = [{ id: 7, kind: 'photo', name: 'Wrist curl' }];
    open('/me');
    const words = 'The photo of "Wrist curl" could not be saved online.';
    expect(await screen.findByText(words)).toBeDefined();
    await tap('OK');
    expect(phone.dismissProblem).toHaveBeenCalledWith(7);
    await phone.saveMe({ language: 'ml' });
    expect(await screen.findByText(ml.problem_photo('Wrist curl'))).toBeDefined();
  });

  it('says that changes wait, but not in the first moment', async () => {
    await phone.saveMe({ daily_goal: 2 });
    open('/me');
    await screen.findByLabelText('My name');
    expect(screen.queryByText(/on this phone only/)).toBeNull();
    const text = await screen.findByText(/^1 change is on this phone only/, {}, { timeout: 3000 });
    expect(text).toBeDefined();
  });
});

describe('leaving', () => {
  it('signs out, or says why not', async () => {
    changed.me = { is_guest: false, username: 'asha' };
    vi.mocked(phone.signOut).mockResolvedValueOnce({ ok: false, code: 'no_internet' });
    vi.mocked(phone.signOut).mockResolvedValueOnce({ ok: true });
    open('/me');
    await tap('Sign out');
    expect((await screen.findByText(/There is no internet/)).textContent).toBeTruthy();
    await tap('Sign out');
    await waitFor(() => expect(address()).toBe('/'));
  });

  it('asks before changes are lost that cannot be sent', async () => {
    changed.me = { is_guest: false, username: 'asha' };
    vi.mocked(phone.signOut).mockResolvedValueOnce({ ok: false, code: 'not_sent' });
    vi.mocked(phone.signOut).mockResolvedValueOnce({ ok: true });
    open('/me');
    await tap('Sign out');
    await tap('Sign out anyway');
    expect(phone.signOut).toHaveBeenLastCalledWith({ drop: true });
    await waitFor(() => expect(address()).toBe('/'));
  });

  it('asks nothing about deleting while the sign-out is still at work', async () => {
    changed.me = { is_guest: false, username: 'asha' };
    vi.mocked(phone.signOut).mockReturnValue(new Promise(() => {}));
    open('/me');
    await tap('Sign out');
    await tap('Delete my account');
    expect(screen.queryByRole('dialog')).toBeNull(); // the answer would be thrown away
  });

  it('asks before it deletes everything, and says that it is at work', async () => {
    let end = (_: phone.Outcome) => {};
    vi.mocked(phone.deleteAccount).mockReturnValue(
      new Promise((done) => {
        end = done;
      }),
    );
    open('/me');
    await tap('Delete everything');
    await tap('Keep it');
    expect(phone.deleteAccount).not.toHaveBeenCalled();
    await tap('Delete everything');
    await tap('Yes, delete');
    expect(phone.deleteAccount).toHaveBeenCalledOnce();
    const atWork = screen.getByRole('button', { name: 'One moment' });
    expect(atWork.getAttribute('aria-disabled')).toBe('true');
    end({ ok: true });
    await waitFor(() => expect(address()).toBe('/'));
  });
});
