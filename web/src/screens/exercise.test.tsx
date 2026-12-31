import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addReady, LIMITS, openPhone, readList, saveMe } from '../db';
import { BODY_PARTS, EXERCISES, type Exercise } from '../library';
import { aboutOf } from '../text';
import { screens as en } from '../text/en/screens';
import { screens as ml } from '../text/ml/screens';
import { address, fact, open, planned, ready, tap, type, under } from './test-tools';

const chin = ready('chin-tuck'); // the same on both sides
const legRaise = ready('straight-leg-raise'); // one leg, then the other
const openOne = ({ id }: Exercise) => open(`/exercises/${id}`);
const value = async (label: string) =>
  (await screen.findByLabelText<HTMLInputElement>(label)).value;
const kept = async () => (await readList())[0];

beforeEach(openPhone);

describe('what to know about an exercise', () => {
  it('is its name, how to do it, and what to look out for', async () => {
    openOne(legRaise);
    expect(await screen.findByRole('heading', { level: 1, name: legRaise.name })).toBeDefined();
    const part = BODY_PARTS.find(({ id }) => id === legRaise.body_part);
    expect(screen.getByText(part?.name ?? '')).toBeDefined();
    expect(screen.getByText(`Physiotherapists say: ${legRaise.also}`)).toBeDefined();
    const steps = (await under('How to do it')).getAllByRole('listitem');
    expect(steps.map((step) => step.lastChild?.textContent)).toEqual(legRaise.steps);
    expect(fact('Where you feel it')).toBe(legRaise.feel);
    expect(fact('Be careful')).toBe(legRaise.careful);
    expect(fact('You need')).toBe(legRaise.needs.map((need) => en.need[need]).join(', '));
    expect(screen.getByText(en.ask_first)).toBeDefined();
  });

  it('says so when nothing is needed', async () => {
    openOne(EXERCISES.find(({ needs }) => !needs.length) as Exercise);
    await screen.findByText('You need');
    expect(fact('You need')).toBe(en.need_nothing);
  });

  it('is there in Malayalam', async () => {
    await saveMe({ language: 'ml' });
    openOne(legRaise);
    const shown = (await under(ml.how_to)).getAllByRole('listitem');
    const { name, steps, careful } = aboutOf(legRaise, 'ml');
    expect(name).not.toBe(legRaise.name);
    expect(screen.getByRole('heading', { level: 1, name })).toBeDefined();
    expect(shown.map((step) => step.lastChild?.textContent)).toEqual(steps);
    expect(screen.getByText(careful)).toBeDefined();
  });

  it('can be seen from the side, also with the keyboard', async () => {
    openOne(chin);
    const coach = await screen.findByRole('slider', { name: 'Turn the coach' });
    const turn = () => Number(coach.getAttribute('aria-valuenow'));
    const press = (key: string) => fireEvent.keyDown(coach, { key });
    expect(turn()).toBe(0);
    press('ArrowRight');
    press('ArrowUp');
    expect(turn()).toBe(20);
    press('ArrowDown');
    for (let count = 0; count < 20; count++) press('ArrowLeft');
    expect(turn()).toBe(-60); // never the back: nobody could copy that
    press('End');
    expect(turn()).toBe(60);
    press('Home');
    expect(turn()).toBe(-60);
    fireEvent.pointerDown(coach, { clientX: 0, pointerId: 1 });
    fireEvent.pointerMove(coach, { clientX: 100, pointerId: 1 });
    expect(turn()).toBe(-15);
    fireEvent.pointerUp(coach, { pointerId: 1 });
    fireEvent.pointerMove(coach, { clientX: 0, pointerId: 1 });
    expect(turn()).toBe(-15);
  });

  it('that is not there any more says so, and leads to the others', async () => {
    open('/exercises/unknown');
    expect(await screen.findByText('This exercise is not here any more.')).toBeDefined();
    await tap('Back', 'link');
    expect(address()).toBe('/exercises');
  });
});

describe('the numbers', () => {
  it('begin as suggested', async () => {
    openOne(legRaise);
    const { reps, hold_seconds, rest_seconds, both_sides } = legRaise.suggested;
    expect(await value('Times')).toBe(String(reps));
    expect(await value('Hold')).toBe(String(hold_seconds));
    expect(await value('Rest in between')).toBe(String(rest_seconds));
    const both = screen.getByRole<HTMLInputElement>('switch', { name: /^Both sides/ });
    expect(both.checked).toBe(both_sides);
  });

  it('stand in one line below the name, and a tap leads to them', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView');
    openOne(chin);
    const { reps, hold_seconds } = chin.suggested;
    await type('Times', String(reps + 1));
    await tap(`${reps + 1} times, hold ${hold_seconds}\u00a0s: Change`);
    const [place] = scrolled.mock.contexts as HTMLElement[];
    expect(place?.contains(screen.getByLabelText('Times'))).toBe(true);
    expect(document.activeElement?.textContent).toBe('How much');
  });

  it('ask for both sides only where there are two', async () => {
    openOne(chin);
    await screen.findByLabelText('Times');
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('say "Move" where nothing is held', async () => {
    openOne(EXERCISES.find(({ moves }) => moves) as Exercise);
    expect(await screen.findByLabelText('Move')).toBeDefined();
    expect(screen.queryByLabelText('Hold')).toBeNull();
  });

  it('can be changed before it is added, wait for the way back, and are then added', async () => {
    const heel = ready('heel-slide');
    const { rest_seconds, both_sides } = heel.suggested;
    const first = openOne(heel);
    await type('Times', '7');
    await tap('Hold: more');
    await tap(/^Both sides/, 'switch');
    expect(await readList()).toEqual([]);
    first.unmount();

    openOne(heel);
    expect(await value('Times')).toBe('7');
    await tap('Add to my plan');
    await waitFor(() => expect(address()).toBe('/'));
    expect(await planned()).toEqual([heel.name]);
    expect(await kept()).toMatchObject({
      reps: 7,
      hold_seconds: heel.suggested.hold_seconds + 1,
      rest_seconds,
      both_sides: !both_sides,
    });
  });

  it('are saved at once when it is in the plan', async () => {
    await addReady([legRaise.id]);
    openOne(legRaise);
    await type('Times', '8');
    await waitFor(async () => expect(await kept()).toMatchObject({ reps: 8 }));
    await tap(/^Both sides/, 'switch');
    const both_sides = !legRaise.suggested.both_sides;
    await waitFor(async () => expect(await kept()).toMatchObject({ reps: 8, both_sides }));
    await type('Times', String(LIMITS.reps.max + 1));
    await waitFor(async () => expect(await kept()).toMatchObject({ reps: LIMITS.reps.max }));
    expect(await kept()).toMatchObject({ workout: { name: legRaise.name, mine: false } });
  });

  it('count every tap, also when somebody taps fast', async () => {
    await addReady([legRaise.id]);
    openOne(legRaise);
    const more = await screen.findByRole('button', { name: 'Times: more' });
    for (let tap = 0; tap < 4; tap++) fireEvent.click(more);
    const reps = legRaise.suggested.reps + 4;
    expect(await value('Times')).toBe(String(reps));
    await waitFor(async () => expect(await kept()).toMatchObject({ reps }));
  });
});

describe('in my plan', () => {
  it('says so, and leads back to where somebody came from', async () => {
    await addReady([chin.id]);
    open('/plan');
    await tap(new RegExp(`^${chin.name}`), 'link');
    await tap('In your plan');
    await waitFor(() => expect(address()).toBe('/plan'));
  });

  it('is taken off, brought back, and added again', async () => {
    await addReady([chin.id], new Map([[chin.id, { ...chin.suggested, reps: 9 }]]));
    openOne(chin);
    await tap('Take out of my plan');
    expect(await screen.findByText(`Taken out: "${chin.name}"`)).toBeDefined();
    expect(await screen.findByRole('button', { name: 'Add to my plan' })).toBeDefined();
    await tap('Undo');
    expect(await screen.findByRole('button', { name: 'In your plan' })).toBeDefined();
    expect(await value('Times')).toBe('9');

    await tap('Take out of my plan');
    const add = await screen.findByRole('button', { name: 'Add to my plan' });
    expect(await value('Times')).toBe('9'); // still my own number, not the suggested one
    fireEvent.click(add);
    await waitFor(() => expect(address()).toBe('/'));
    expect(await planned()).toEqual([chin.name]);
    expect(await kept()).toMatchObject({ reps: 9 });
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('shows what is saved after Undo, not what was tried in between', async () => {
    await addReady([chin.id]);
    openOne(chin);
    await tap('Take out of my plan');
    await screen.findByRole('button', { name: 'Add to my plan' });
    await tap('Times: more');
    expect(await value('Times')).toBe(String(chin.suggested.reps + 1));
    await tap('Undo');
    await screen.findByRole('button', { name: 'In your plan' });
    expect(await value('Times')).toBe(String(chin.suggested.reps));
    expect(await kept()).toMatchObject({ reps: chin.suggested.reps });
  });

  it('gives the focus to the name when the button that had it is gone', async () => {
    await addReady([chin.id]);
    openOne(chin);
    const bin = await screen.findByRole('button', { name: 'Take out of my plan' });
    bin.focus();
    fireEvent.click(bin);
    const undo = await screen.findByRole('button', { name: 'Undo' });
    const name = screen.getByRole('heading', { level: 1 });
    await waitFor(() => expect(document.activeElement).toBe(name));
    undo.focus();
    fireEvent.click(undo);
    await screen.findByRole('button', { name: 'In your plan' });
    await waitFor(() => expect(document.activeElement).toBe(name));
  });

  it('has the numbers on the screen when it is added again right away', async () => {
    const twist = ready('towel-twist');
    await addReady([twist.id]);
    openOne(twist);
    await tap('Take out of my plan');
    await screen.findByRole('button', { name: 'Add to my plan' });
    await type('Times', '6');
    await tap('Add to my plan');
    await waitFor(() => expect(address()).toBe('/'));
    await waitFor(async () => expect(await kept()).toMatchObject({ reps: 6 }));
  });
});
