import { render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { openPhone, saveMe } from '../db';
import { useText } from '.';
import { screens as ml } from './ml/screens';

afterEach(() => localStorage.clear());

function Title() {
  return <h1>{useText().title_me}</h1>;
}

it('is kept for the next time as soon as one text is shown in it', async () => {
  await openPhone();
  await saveMe({ language: 'ml' });
  const kept: (string | null)[] = [];
  /** At the very moment when the text changes. */
  const seen = new MutationObserver(() => kept.push(localStorage.getItem('physiocoach-language')));
  render(<Title />);
  seen.observe(document.body, { subtree: true, characterData: true, childList: true });
  await screen.findByText(ml.title_me);
  seen.disconnect();
  expect(kept).toEqual(['ml']);
});
