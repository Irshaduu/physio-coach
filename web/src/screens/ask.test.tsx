/** Asking the coach. What she finds is tested in answers.test.ts. */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { addReady, openPhone, readList, saveMe } from '../db';
import { LANGUAGES } from '../text/languages';
import { address, backKey, open, ready, tap, type, where } from './test-tools';

vi.mock('../figure/living', () => import('./test-figure'));

beforeEach(openPhone);

/** The first one: below an answer all questions are there once more. */
const question = async (name: string) => (await screen.findAllByText(name))[0]?.closest('details');
const ask = (words: string) => type('Your question', words);
/** What a screen reader says as soon as an answer is there. */
const said = () => within(screen.getByRole('main')).queryByRole('status')?.textContent;

it('is there in another language, also when that is chosen before the first answers have come', async () => {
  let come = () => {};
  const slow = new Promise<void>((go) => {
    come = go;
  });
  const english = LANGUAGES.en.ask;
  vi.spyOn(LANGUAGES.en, 'ask').mockImplementation(async () => {
    await slow;
    return english();
  });
  open('/ask');
  await screen.findByText('One moment');
  await saveMe({ language: 'ml' });
  come();
  expect(await screen.findByText('ശബ്ദം കേൾക്കുന്നില്ല')).toBeDefined();
});

it('says so when the answers do not come, and gets them with the next tap', async () => {
  const missing = vi.spyOn(LANGUAGES.id, 'ask').mockRejectedValueOnce(new Error('No internet'));
  await saveMe({ language: 'id' });
  open('/ask');
  expect((await screen.findByRole('alert')).textContent).toContain('Tidak ada internet');
  await tap('Coba lagi');
  expect(await question('Suaranya tidak terdengar')).toBeDefined();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(missing).toHaveBeenCalledTimes(2);
});

it('shows what people ask most, about the body and about the app', async () => {
  open('/ask');
  for (const [part, name] of [
    ['Your body', 'It hurts. What should I do?'],
    ['The app', 'I hear nothing'],
  ] as const) {
    const title = await screen.findByRole('heading', { name: part });
    const questions = within(title.closest('section') as HTMLElement);
    expect(questions.getByText(name).closest('details')?.open).toBe(false);
  }
});

it('answers while somebody types, with all questions below, and only those when it is empty', async () => {
  open('/ask');
  await ask('no sound');
  await waitFor(() => expect(screen.getAllByText('I hear nothing')).toHaveLength(2));
  const [answer, below] = screen.getAllByText('I hear nothing').map((it) => it.closest('details'));
  expect([answer?.open, below?.open]).toEqual([true, false]);
  await ask('');
  await waitFor(() => expect(screen.getAllByText('I hear nothing')).toHaveLength(1));
  expect((await question('I hear nothing'))?.open).toBe(false);
});

it('says the answer to who does not see it, and the next one, too', async () => {
  open('/ask');
  await ask('no sound');
  await waitFor(() => expect(said()).toMatch(/^I hear nothing Turn the volume up/));
  await ask('do you have plank');
  await waitFor(() => expect(said()).toMatch(/^I have this for you: .*Plank on your forearms/));
});

it('leads to where something can be done', async () => {
  open('/ask');
  await ask('how do I begin');
  await waitFor(async () => expect((await question('How do I begin?'))?.open).toBe(true));
  const [way] = screen.getAllByRole('link', { name: 'Choose my exercises' });
  fireEvent.click(way as HTMLElement);
  expect(address()).toBe('/exercises');
});

it('shows the way to the plan only when there is one', async () => {
  const shown = open('/ask');
  await ask('change my plan');
  await waitFor(async () => expect((await question('How do I change my plan?'))?.open).toBe(true));
  expect(screen.queryByRole('link', { name: 'My plan' })).toBeNull();
  shown.unmount();
  await addReady([ready('plank').id]);
  open('/ask');
  await ask('change my plan');
  const [way] = await screen.findAllByRole('link', { name: 'My plan' });
  fireEvent.click(way as HTMLElement);
  expect(address()).toBe('/plan');
});

it('finds the part of the body, with its ready sets', async () => {
  open('/ask');
  await ask('something for my knee');
  await tap(/^Knee/, 'link');
  expect(address()).toBe('/exercises');
  expect(where()).toBe('?part=knee');
});

it('finds an exercise, and the question is still there on the way back', async () => {
  open('/ask');
  await ask('do you have plank');
  await tap(/^Plank on your forearms/, 'link');
  expect(address()).toBe(`/exercises/${ready('plank').id}`);
  backKey();
  const field = (await screen.findByLabelText('Your question')) as HTMLInputElement;
  expect(field.value).toBe('do you have plank');
  expect(await screen.findByRole('link', { name: /^Plank on your forearms/ })).toBeDefined();
});

it('puts an exercise into the plan with one tap, without leaving the answer', async () => {
  open('/ask');
  await ask('do you have plank');
  await tap('Add to my plan: Plank on your forearms');
  await screen.findByRole('button', { name: 'In your plan: Plank on your forearms' });
  expect((await readList()).map(({ workout }) => workout.id)).toEqual([ready('plank').id]);
  expect(address()).toBe('/ask');
});

it('shows a few of many exercises, and all of them with one tap', async () => {
  open('/ask');
  await ask('towel');
  await screen.findByText('I have this for you:');
  const count = () => screen.getAllByRole('link', { name: /times/ }).length;
  expect(count()).toBe(6); // on a phone the last two are hidden
  fireEvent.click(screen.getByRole('button', { name: /^See all/ }));
  await waitFor(() => expect(count()).toBeGreaterThan(6));
  expect(screen.queryByRole('button', { name: /^See all/ })).toBeNull();
});

it('helps to make an exercise that is missing', async () => {
  open('/ask');
  await ask('swimming');
  await waitFor(() => expect(said()).toMatch(/^I do not know that/));
  const [own] = screen.getAllByRole('link', { name: 'Make my own exercise' });
  fireEvent.click(own as HTMLElement);
  expect(address()).toBe('/new');
});

it('never shows an exercise beside a warning sign', async () => {
  open('/ask');
  await ask('chest pain when I do the plank');
  await waitFor(async () =>
    expect((await question('Chest pain, or hard to breathe'))?.open).toBe(true),
  );
  expect(document.querySelectorAll('details')).toHaveLength(1);
  expect(screen.queryByText('I have this for you:')).toBeNull();
});

it('does not leave alone who does not want to live any more: one tap calls for help', async () => {
  open('/ask');
  await ask('I dont want to live any more');
  const call = await screen.findByRole('link', { name: '14416' });
  expect(call.getAttribute('href')).toBe('tel:14416');
  expect(document.querySelectorAll('details')).toHaveLength(1);
});
