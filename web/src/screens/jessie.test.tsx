/**
 * Jessie in the bar, her card, and the page with all questions, without an AI. What she finds is tested in
 * answers.test.ts, and what the AI says in ask-ai.test.tsx.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addReady, openPhone, readList, saveMe } from '../db';
import { answersOf } from '../text/answers';
import { LANGUAGES } from '../text/languages';
import { Talk } from './talk';
import { address, backKey, open, ready, tap, type, where } from './test-tools';
import { fetchHelp } from './when-there';

vi.mock('../figure/living', () => import('./test-figure'));

beforeEach(openPhone);

const card = () => screen.queryByRole('dialog', { name: 'Jessie here' });
/** Opens the app on this page, and there her card. */
async function call(page = '/progress') {
  const shown = open(page);
  await tap('Jessie here');
  await screen.findByText('How can I help?');
  return shown;
}
async function ask(words: string) {
  await type('Your question', words);
  await tap('Ask');
}
/** Somebody who is in the field in the moment in which it appears. */
function Quick() {
  useLayoutEffect(() => screen.getByRole('textbox').focus(), []);
  return null;
}
/** The greeting, or the newest question with its answer. */
const shown = () => {
  const talk = card()?.querySelector('[data-reply]');
  return within((talk ? [...talk.children].at(-2) : card()) as HTMLElement); // the last is only said
};
/** What somebody has tapped needs no title: the question stands above its answer. */
const title = () =>
  (shown().queryByRole('heading') ?? shown().getAllByRole('paragraph')[0])?.textContent;
/** What a screen reader says as soon as an answer is there. */
const said = () => within(card() as HTMLElement).queryByRole('status')?.textContent;
const choices = () =>
  within(within(card() as HTMLElement).getByRole('list'))
    .getAllByRole('button')
    .map((each) => each.textContent);

describe('her card', () => {
  it('greets, with four short choices: others once there is a plan', async () => {
    const first = await call();
    expect(title()).toBe("Hi, I'm Jessie!");
    expect(choices()).toEqual(['It hurts', 'Which exercises?', 'How do I begin?', 'No sound']);
    first.unmount();
    await addReady([ready('plank').id]);
    await call();
    await waitFor(() =>
      expect(choices()).toEqual(['It hurts', 'How often?', 'Change my plan', 'No sound']),
    );
  });

  it('is open or not, and her button says which: the bar shows that', async () => {
    const isOpen = () => screen.getByRole('button', { name: 'Jessie here' }).ariaExpanded;
    open('/progress');
    await screen.findByRole('button', { name: 'Jessie here' });
    expect(isOpen()).toBe('false');
    await tap('Jessie here');
    expect(isOpen()).toBe('true');
    await tap('Close');
    expect(isOpen()).toBe('false');
  });

  it('goes with its button, a tap beside it, Escape or the back key, and on every other page', async () => {
    await call();
    await tap('Close');
    expect(card()).toBeNull();
    await tap('Jessie here');
    fireEvent.click(await screen.findByText('How can I help?')); // not beside it
    expect(card()).not.toBeNull();
    fireEvent.click(card() as HTMLElement);
    expect(card()).toBeNull();
    await tap('Jessie here');
    fireEvent(card() as HTMLElement, new Event('cancel', { cancelable: true }));
    expect(card()).toBeNull();
    await tap('Jessie here');
    fireEvent.click(await screen.findByRole('link', { name: 'All questions' }));
    expect(address()).toBe('/ask');
    expect(card()).toBeNull();
  });

  it('shows her when all of her has come, and never without her arm', async () => {
    await call();
    const [body, , arm] = (card() as HTMLElement).querySelectorAll('img');
    if (!body || !arm) throw new Error('She is not there');
    fireEvent.load(body);
    expect(body.parentElement?.className).toContain('invisible');
    expect(arm.className).not.toContain('wave'); // nobody would see it
    fireEvent.load(arm);
    expect(body.parentElement?.className).not.toContain('invisible');
    expect(arm.className).toContain('wave');
  });

  it('is read from its beginning on a phone, and never takes somebody out of the field', async () => {
    vi.stubGlobal('matchMedia', (what: string) => ({ matches: what === '(pointer: coarse)' }));
    await fetchHelp('en');
    const talk = <Talk key="talk" language="en" talk={[]} onTalk={() => {}} />;
    const calm = render(talk, { wrapper: MemoryRouter });
    expect(document.activeElement).toBe(screen.getByRole('heading').closest('[tabindex]'));
    calm.unmount();
    render([talk, <Quick key="quick" />], { wrapper: MemoryRouter });
    expect(document.activeElement).toBe(screen.getByRole('textbox'));
    vi.unstubAllGlobals();
  });

  it('is not there while somebody exercises', async () => {
    await addReady([ready('plank').id]);
    open('/');
    await screen.findByRole('button', { name: 'Jessie here' });
    await tap('Start');
    await screen.findByRole('button', { name: 'Pause' });
    expect(screen.queryByRole('button', { name: 'Jessie here' })).toBeNull();
  });

  it('says so when the answers do not come, and gets them with the next tap', async () => {
    const missing = vi.spyOn(LANGUAGES.id, 'ask').mockRejectedValue(new Error('No internet'));
    await saveMe({ language: 'id' });
    open('/progress');
    await screen.findByRole('link', { name: 'Beranda' }); // it has heard of the language
    await tap('Jessie here');
    expect((await screen.findByRole('alert')).textContent).toContain('Tidak ada internet');
    missing.mockRestore();
    await tap('Coba lagi');
    expect(await screen.findByText('Ada yang bisa saya bantu?')).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

it('stands above the keyboard of a phone, and is back at its place when that goes', async () => {
  const view = Object.assign(new EventTarget(), { offsetTop: 0, height: window.innerHeight });
  vi.stubGlobal('visualViewport', view);
  await call();
  const keyboard = (high: number) => {
    view.height = window.innerHeight - high;
    fireEvent(view as unknown as Window, new Event('resize'));
    return [card()?.style.getPropertyValue('--covered'), card()?.hasAttribute('data-typing')];
  };
  expect(keyboard(300)).toEqual(['300px', true]);
  expect(keyboard(0)).toEqual(['0px', false]);
  expect(keyboard(56)).toEqual(['0px', false]); // only the bar of the browser
  vi.unstubAllGlobals();
});

describe('an answer', () => {
  it('about the app is short, and has the rest behind "More"', async () => {
    await call();
    await tap('No sound');
    const { answer, more } = answersOf('en').app.sound;
    expect(title()).toBe('I hear nothing');
    expect(screen.getByText(answer)).toBeDefined();
    expect(card()?.textContent).not.toContain(more);
    await tap('More');
    expect(screen.getByText(`${answer} ${more}`)).toBeDefined();
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
    await tap('Back');
    expect(title()).toBe("Hi, I'm Jessie!");
  });

  it('about pain is there at once, all of it', async () => {
    await call();
    await tap('It hurts');
    for (const part of answersOf('en').body.pain.answer.split('\n')) {
      expect(screen.getByText(part)).toBeDefined();
    }
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
  });

  it('comes for what somebody types, is said to who does not see it, and the next one, too', async () => {
    await call();
    await ask('no sound');
    expect(title()).toBe('I hear nothing');
    expect(said()).toMatch(/^I hear nothing Turn the volume up/);
    expect((screen.getByLabelText('Your question') as HTMLInputElement).value).toBe('');
    await ask('do you have plank');
    expect(said()).toMatch(/^I have this for you: .*Plank on your forearms/);
  });

  it('is not needed for an empty question', async () => {
    await call();
    await ask('  ');
    expect(title()).toBe("Hi, I'm Jessie!");
  });

  it('leads to where something can be done', async () => {
    await call();
    await tap('How do I begin?');
    await tap('Choose my exercises', 'link');
    expect(address()).toBe('/exercises');
    expect(card()).toBeNull();
  });

  it('shows the way to the plan only when there is one', async () => {
    const shown = await call();
    await ask('change my plan');
    expect(title()).toBe('How do I change my plan?');
    expect(screen.queryByRole('link', { name: 'My plan' })).toBeNull();
    shown.unmount();
    await addReady([ready('plank').id]);
    await call();
    await ask('change my plan');
    await tap('My plan', 'link');
    expect(address()).toBe('/plan');
  });

  it('has a second one that fits below it, one tap away', async () => {
    await call();
    await ask('no sound and I forgot my password');
    const first = title();
    const other = first === 'I hear nothing' ? 'I forgot my password' : 'I hear nothing';
    await tap(other);
    expect(title()).toBe(other);
  });
});

describe('looking for an exercise', () => {
  it('finds the part of the body, with its ready sets', async () => {
    await call();
    await ask('something for my knee');
    await tap(/^Knee/, 'link');
    expect(address()).toBe('/exercises');
    expect(where()).toBe('?part=knee');
  });

  it('puts one into the plan with one tap, without leaving the answer', async () => {
    await call();
    await ask('do you have plank');
    await tap('Add to my plan: Plank on your forearms');
    await screen.findByRole('button', { name: 'In your plan: Plank on your forearms' });
    expect((await readList()).map(({ workout }) => workout.id)).toEqual([ready('plank').id]);
    expect(card()).not.toBeNull();
  });

  it('is still there on the way back from one of them, and gone after a tap on a place', async () => {
    await call();
    await ask('do you have plank');
    await tap(/^Plank on your forearms/, 'link');
    expect(address()).toBe(`/exercises/${ready('plank').id}`);
    expect(card()).toBeNull();
    backKey();
    expect(title()).toBe('I have this for you:');
    await tap('Close');
    await tap('Me', 'link');
    await tap('Progress', 'link');
    expect(card()).toBeNull();
  });

  it('helps to make one that is missing', async () => {
    await call();
    await ask('swimming');
    expect(title()).toBe('I do not know that.');
    expect(said()).toMatch(/^I do not know that\. Try one other word/);
    await tap('Make my own exercise', 'link');
    expect(address()).toBe('/new');
  });

  it('never shows an exercise beside a warning sign', async () => {
    await call();
    await ask('chest pain when I do the plank');
    expect(title()).toBe('Chest pain, or hard to breathe');
    expect(card()?.textContent).toContain('call an ambulance now');
    expect(screen.queryByText('I have this for you:')).toBeNull();
    expect(within(card() as HTMLElement).queryByRole('link')).toBeNull();
  });
});

it('does not leave alone who does not want to live any more: one tap calls for help', async () => {
  await call();
  await ask('I dont want to live any more');
  const help = await screen.findByRole('link', { name: '14416' });
  expect(help.getAttribute('href')).toBe('tel:14416');
  expect(title()).toBe('You are not alone');
});

describe('the page with all questions', () => {
  it('has them about the body and about the app, each with its whole answer', async () => {
    open('/ask');
    for (const [part, name] of [
      ['Your body', 'It hurts. What should I do?'],
      ['The app', 'I hear nothing'],
    ] as const) {
      const heading = await screen.findByRole('heading', { name: part });
      const questions = within(heading.closest('section') as HTMLElement);
      expect(questions.getByText(name).closest('details')?.open).toBe(false);
    }
    const { answer, more } = answersOf('en').app.sound;
    expect(screen.getByText(`${answer} ${more}`)).toBeDefined();
  });

  it('stays in the language of before until the answers in the new one have come', async () => {
    let come = () => {};
    const slow = new Promise<void>((go) => {
      come = go;
    });
    const malayalam = LANGUAGES.ml.ask;
    vi.spyOn(LANGUAGES.ml, 'ask').mockImplementation(async () => {
      await slow;
      return malayalam();
    });
    open('/ask');
    await screen.findByText('I hear nothing');
    await saveMe({ language: 'ml' });
    await screen.findByRole('heading', { level: 1, name: 'എല്ലാ ചോദ്യങ്ങളും' });
    expect(screen.getByText('I hear nothing')).toBeDefined();
    come();
    expect(await screen.findByText('ശബ്ദം കേൾക്കുന്നില്ല')).toBeDefined();
    expect(screen.queryByText('I hear nothing')).toBeNull();
  });
});
