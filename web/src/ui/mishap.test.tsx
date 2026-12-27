import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Mishap } from './mishap';

function Broken(): never {
  throw new Error('a mistake in the app');
}

it('there is a way on when a screen breaks, and no empty page', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(
    <Mishap>
      <Broken />
    </Mishap>,
  );
  expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeDefined();
  expect(screen.getByText('Your exercises and your progress are safe.')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Go to my plan' })).toBeDefined();
});

it('is not in the way otherwise', () => {
  render(
    <Mishap>
      <p>All is well</p>
    </Mishap>,
  );
  expect(screen.getByText('All is well')).toBeDefined();
});
