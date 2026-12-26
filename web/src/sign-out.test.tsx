import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { openPhone, signIn, signOut } from './db';
import { FakeServer } from './db/fake-server';
import { open, type } from './screens/test-tools';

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
