import { act, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { openPhone, saveMe } from '../db';
import { LANGUAGES } from '../text/languages';
import { ask as ml } from '../text/ml/ask';
import { screens } from '../text/ml/screens';
import { open, tap, type } from './test-tools';

beforeEach(openPhone);

it('a half typed question stays when another tab changes the language, and her card never goes for a moment', async () => {
  const load = LANGUAGES.ml.ask;
  let come = () => {};
  vi.spyOn(LANGUAGES.ml, 'ask').mockImplementation(async () => {
    await new Promise<void>((go) => {
      come = go;
    });
    return load();
  });
  open('/progress');
  await tap('Jessie here');
  await type('Your question', 'why does my');
  const field = screen.getByRole<HTMLInputElement>('textbox');
  await act(() => saveMe({ language: 'ml' }));
  await screen.findByRole('heading', { name: screens.title_progress });
  expect(field.isConnected).toBe(true); // the answers in Malayalam are still on their way
  await act(async () => come());
  await waitFor(() => expect(field.placeholder).toBe(ml.page.question));
  expect(field.isConnected).toBe(true);
  expect(field.value).toBe('why does my');
});
