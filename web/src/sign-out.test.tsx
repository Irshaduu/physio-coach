import { act, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { openPhone, readList, signIn, signOut } from './db';
import { FakeServer } from './db/fake-server';
import { open, ready, tap, type } from './screens/test-tools';

it('shows the next person on this phone nothing of a half-typed workout', async () => {
  const server = new FakeServer();
  server.add('asha');
  await openPhone();
  expect(await signIn('asha', 'right')).toEqual({ ok: true });

  const form = open('/new');
  await type('Name', 'After my knee operation');
  form.unmount();
  expect(await signOut()).toEqual({ ok: true });

  open('/new');
  await screen.findByLabelText('Name');
  expect(screen.queryByDisplayValue('After my knee operation')).toBeNull();
});

it('nor the numbers that somebody has chosen for an exercise', async () => {
  new FakeServer().add('asha');
  await openPhone();
  expect(await signIn('asha', 'right')).toEqual({ ok: true });
  const { id, suggested } = ready('plank');
  const page = open(`/exercises/${id}`);
  await tap('Times: more');
  await tap('Add to my plan');
  await waitFor(async () => expect(await readList()).toMatchObject([{ reps: suggested.reps + 1 }]));
  page.unmount();
  expect(await signOut()).toEqual({ ok: true });

  open(`/exercises/${id}`);
  await tap('Add to my plan');
  await waitFor(async () => expect(await readList()).toMatchObject([{ reps: suggested.reps }]));
});

it('nor what somebody has talked about with Jessie, or only half typed', async () => {
  const card = () => screen.getByRole('dialog', { name: 'Jessie here' });
  new FakeServer().add('asha');
  await openPhone();
  expect(await signIn('asha', 'right')).toEqual({ ok: true });
  const page = open('/progress');
  await tap('Jessie here');
  await type('Your question', 'no sound');
  await tap('Ask');
  await waitFor(() => expect(card().textContent).toContain('no sound'));
  await type('Your question', 'My knee is swollen since');
  await act(async () => void (await signOut()));
  page.unmount();

  open('/progress');
  await tap('Jessie here');
  expect((await screen.findByLabelText<HTMLInputElement>('Your question')).value).toBe('');
  expect(card().textContent).not.toContain('no sound');
});

it('nor anything in another tab that is still open', async () => {
  new FakeServer().add('asha');
  await openPhone();
  expect(await signIn('asha', 'right')).toEqual({ ok: true });
  vi.resetModules();
  const other = await import('./db');
  const { half } = await import('./screens/talk-kept');
  const { answers } = await import('./db/schema');
  half.typed = 'My knee is swollen since';
  answers.set('wants-ai', true);
  other.forgetWithOthers();
  await waitFor(async () => expect((await other.readMe())?.username).toBe('asha'));
  await new Promise((done) => setTimeout(done, 50)); // it knows whose phone this is
  expect([half.typed, answers.size]).toEqual(['My knee is swollen since', 1]);
  expect(await signOut()).toEqual({ ok: true });
  await waitFor(() => expect(half.typed).toBe(''));
  expect((await import('./db/schema')).answers.has('wants-ai')).toBe(false);
});
