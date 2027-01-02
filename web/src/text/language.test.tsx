import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openPhone, readMe, saveMe } from '../db';
import { tap } from '../screens/test-tools';
import { LanguageButton, LanguageNames } from '../ui/language-button';
import { saveTapped, useText } from '.';
import { screens as id } from './id/screens';
import { screens as ml } from './ml/screens';
import { fetchLanguage, firstLanguage } from './texts';

vi.mock('./texts', { spy: true });
vi.mock('../db', { spy: true });

const title = () => screen.getByRole('heading', { level: 1 }).textContent;
const chance = () => act(() => new Promise((done) => setTimeout(done, 50)));
/** What the screen shows, what the table has, and what the app begins with the next time. */
const everywhere = async () => [title(), (await readMe())?.language, firstLanguage()];

function Page({ names = false }) {
  return (
    <>
      <h1>{useText().title_me}</h1>
      {names ? <LanguageNames /> : <LanguageButton />}
    </>
  );
}

/** A page in English, and it has heard so from the table. */
async function inEnglish(page = <Page />) {
  render(page);
  await chance();
  await waitFor(() => expect(title()).toBe('Me'));
}

/** The next words that are asked for stay on their way, until the test lets them come, or not. */
function onTheWay() {
  let end = (_: boolean) => {};
  vi.mocked(fetchLanguage).mockImplementationOnce(
    () =>
      new Promise((done) => {
        end = done;
      }),
  );
  return (isHere: boolean) => act(async () => end(isHere));
}

beforeEach(openPhone);
afterEach(() => vi.useRealTimers());

it('is kept for the next time as soon as one text is shown in it', async () => {
  await saveMe({ language: 'ml' });
  const kept = new Set<string>();
  /** At the very moment when the text changes. */
  const seen = new MutationObserver(() => {
    if (title() === ml.title_me) kept.add(firstLanguage());
  });
  seen.observe(document.body, { subtree: true, characterData: true, childList: true });
  render(<Page />);
  await screen.findByText(ml.title_me);
  seen.disconnect();
  expect([...kept]).toEqual(['ml']);
});

it('the newest tap wins, also when the words of the one before come later', async () => {
  await inEnglish(<Page names />);
  const malayalam = onTheWay();
  await tap('മലയാളം');
  expect(title()).toBe('Me');
  await tap('Indonesia');
  await waitFor(() => expect(title()).toBe(id.title_me));
  await malayalam(true);
  await chance();
  expect(await everywhere()).toEqual([id.title_me, 'id', 'id']);
});

it('the list goes and every text changes in one step, and says at once what was tapped', async () => {
  await inEnglish();
  await tap('Language: English');
  const steps: string[] = [];
  const seen = new MutationObserver(() => {
    const on = document.querySelector('dialog [aria-pressed=true]')?.textContent;
    steps.push(on ? `list, ${on}` : `${title()}`);
  });
  seen.observe(document.body, { subtree: true, childList: true, attributes: true });
  const malayalam = onTheWay();
  await tap('മലയാളം');
  expect(steps).toEqual(['list, മലയാളം']);
  await malayalam(true);
  await chance();
  seen.disconnect();
  expect([...new Set(steps)]).toEqual(['list, മലയാളം', ml.title_me]);
});

it('whoever shuts the list while the words are on their way keeps the language', async () => {
  await inEnglish();
  await tap('Language: English');
  const malayalam = onTheWay();
  await tap('മലയാളം');
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
  await malayalam(true);
  await chance();
  expect(await everywhere()).toEqual(['Me', 'en', 'en']);
});

it('a change in another tab takes the place of a tap that is on its way, and nothing waits for ever', async () => {
  await inEnglish();
  await tap('Language: English');
  const malayalam = onTheWay();
  await tap('മലയാളം');
  expect(screen.getByText('One moment')).toBeDefined();
  await act(() => saveMe({ language: 'id' }));
  await waitFor(() => expect(title()).toBe(id.title_me));
  await malayalam(true);
  await chance();
  expect(await everywhere()).toEqual([id.title_me, 'id', 'id']);
  expect(screen.queryByText(id.please_wait)).toBeNull();
  expect(screen.getByRole('button', { pressed: true }).textContent).toBe('Indonesia');
});

it('words that do not come: the list says so, and everything stays as it is', async () => {
  await inEnglish();
  await tap('Language: English');
  const malayalam = onTheWay();
  await tap('മലയാളം');
  await malayalam(false);
  expect(screen.getByRole('alert').textContent).toMatch(/There is no internet/);
  const on = screen.getByRole('button', { pressed: true });
  expect(on.textContent).toBe('English');
  expect(await everywhere()).toEqual(['Me', 'en', 'en']);
});

it('a language that was chosen on another phone comes as soon as there is internet again', async () => {
  await inEnglish();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
  vi.mocked(fetchLanguage).mockResolvedValueOnce(false);
  await saveMe({ language: 'ml' });
  await waitFor(() => expect(fetchLanguage).toHaveBeenLastCalledWith('ml'));
  expect(title()).toBe('Me');
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(title()).toBe(ml.title_me);
});

it('changes on a phone that is full, too, and is saved as soon as there is room', async () => {
  vi.mocked(saveMe).mockRejectedValueOnce(new Error('QuotaExceededError'));
  await inEnglish(<Page names />);
  await tap('മലയാളം');
  await waitFor(() => expect(title()).toBe(ml.title_me));
  expect(await everywhere()).toEqual([ml.title_me, 'en', 'ml']);
  await act(() => saveMe({ name: 'Asha' })); // the table tells of English once more
  await chance();
  expect(title()).toBe(ml.title_me);
  await act(saveTapped); // as when the app opens the next time
  expect(await everywhere()).toEqual([ml.title_me, 'ml', 'ml']);
  await act(() => saveMe({ language: 'id' })); // from now on it hears of other tabs again
  await waitFor(() => expect(title()).toBe(id.title_me));
});
