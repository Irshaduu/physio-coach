/** What is left of a talk with Jessie when her card was shut. */
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as phone from '../db';
import { open, own, tap, type } from './test-tools';

vi.mock('../db', { spy: true });

const card = () => screen.getByRole('dialog', { name: 'Jessie here' });
const field = () => screen.findByLabelText<HTMLInputElement>('Your question');
const QUESTION = 'My knee is swollen since the operation in May, what can I do';
/** What she says stands in two places: on the card, and for who does not see it. */
const says = async (words: string) =>
  waitFor(() => expect(card().querySelector('[data-reply]')?.textContent).toContain(words));

beforeEach(async () => {
  await phone.openPhone();
  await phone.goOnAsGuest();
  await own('Wrist curl');
});
afterEach(() => {
  delete document.documentElement.dataset.ai;
});

it.each([
  ['a tap beside the card, which also hides the keyboard', () => fireEvent.click(card())],
  ['Close', () => tap('Close')],
])('a half-typed question is still there after %s', async (_, shut) => {
  open('/progress');
  await tap('Jessie here');
  await type('Your question', QUESTION);
  await shut();
  expect(screen.queryByRole('dialog')).toBeNull();
  await tap('Jessie here');
  expect((await field()).value).toBe(QUESTION);
  await tap('Ask');
  await says(QUESTION);
  expect((await field()).value).toBe('');
});

describe('the talk', () => {
  it('is still there in a pause', async () => {
    open('/');
    await tap('Jessie here');
    await type('Your question', 'no sound');
    await tap('Ask');
    await says('no sound');
    await tap('Close');
    await tap('Start');
    await tap('Pause');
    await screen.findByRole('button', { name: 'Continue' });
    await tap('Jessie here');
    await says('no sound');
    await tap('Back'); // to her greeting
    expect(card().querySelector('[data-reply]')).toBeNull();
  });

  it('has the answer that came while somebody was exercising', async () => {
    document.documentElement.dataset.ai = 'on';
    let come = (_: unknown) => {};
    vi.mocked(phone.askJessie).mockReturnValueOnce(
      new Promise((done) => {
        come = done;
      }) as never,
    );
    await phone.saveWantsAi(true);
    open('/');
    await tap('Jessie here');
    await field();
    await act(() => new Promise((done) => setTimeout(done, 50))); // the table has told of the OK
    await type('Your question', 'how often should I do it');
    await tap('Ask');
    await waitFor(() => expect(phone.askJessie).toHaveBeenCalled());
    await tap('Close');
    await tap('Start');
    await screen.findByRole('button', { name: 'Pause' });
    const answer = { alarm: 'none', topic: 'none', part: 'none', exercises: [], language: 'en' };
    await act(async () => come({ ok: true, data: { ...answer, say: 'Twice a day.' } }));
    await tap('Pause');
    await screen.findByRole('button', { name: 'Continue' });
    await tap('Jessie here');
    await says('Twice a day.');
  });
});
