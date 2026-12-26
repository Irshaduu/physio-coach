import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';
import { Screens } from './app';
import { openPhone, saveMe } from './db';

it.each([
  ['/', 'It counts out loud. You just move.'],
  ['/new', 'New workout'],
  ['/workouts/some-id', 'Change workout'],
  ['/ready', 'Ready workouts'],
  ['/go', 'Workout'],
  ['/done', 'Well done'],
  ['/progress', 'My progress'],
  ['/me', 'Me'],
  ['/save', 'Save my progress'],
  ['/sign-in', 'Sign in'],
  ['/demo', 'Demo'],
  ['/somewhere/else', 'It counts out loud. You just move.'],
])('%s opens "%s"', async (address, title) => {
  render(
    <MemoryRouter initialEntries={[address]}>
      <Screens />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('heading', { level: 1, name: title })).toBeDefined();
});

it('speaks the user’s language', async () => {
  await openPhone();
  await saveMe({ language: 'ml' });
  render(
    <MemoryRouter>
      <Screens />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('link', { name: 'പുരോഗതി' })).toBeDefined();
});
