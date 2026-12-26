import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { GoogleButton } from './google-button';

const script = () => document.head.querySelector('script[src*="accounts.google.com"]') as Element;

it('loads Google once, tries again after a failure, and hands over the answer', async () => {
  const [onCredential, onMissing] = [vi.fn(), vi.fn()];
  const button = <GoogleButton onCredential={onCredential} onMissing={onMissing} />;

  const first = render(button);
  fireEvent.error(script());
  await waitFor(() => expect(onMissing).toHaveBeenCalledOnce());
  expect(script()).toBeNull();
  first.unmount();

  let answer: (answer: { credential: string }) => void = () => {};
  const renderButton = vi.fn();
  window.google = {
    accounts: {
      id: {
        initialize: ({ callback }) => {
          answer = callback;
        },
        renderButton,
      },
    },
  };
  render(button);
  fireEvent.load(script());
  await waitFor(() => expect(renderButton).toHaveBeenCalledOnce());
  act(() => answer({ credential: 'signed-by-google' }));
  expect(onCredential).toHaveBeenCalledWith('signed-by-google');
});
