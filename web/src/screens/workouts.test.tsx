import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as coach from '../coach';
import { addReady, openPhone, READY, STARTING_NUMBERS, saveMe, saveWorkout } from '../db';
import { newId } from '../id';
import { address, open, tap } from './test-tools';

vi.mock('../coach');

const names = () => screen.getAllByRole('listitem').map((item) => within(item).getByRole('strong'));
const add = async (...all: string[]) => {
  for (const name of all) {
    await saveWorkout({ id: newId(), name, description: '', ...STARTING_NUMBERS });
  }
};

beforeEach(async () => {
  vi.mocked(coach.useOpenSession).mockReturnValue(null);
  vi.mocked(coach.useListMinutes).mockReturnValue(62);
  vi.mocked(coach.useRun).mockReturnValue(null);
  await openPhone();
});

describe('the first time', () => {
  it('shows three steps and what to press', async () => {
    open();
    expect(await screen.findByRole('link', { name: 'Create my first workout' })).toBeDefined();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    await tap('I have an account', 'link');
    expect(address()).toBe('/sign-in');
  });

  it('is not shown while the list is still being read', async () => {
    await add('Wrist curl');
    open();
    expect(screen.queryByRole('heading')).toBeNull();
    expect(await screen.findByRole('heading', { name: 'My workouts' })).toBeDefined();
  });

  it('takes the whole knee plan in one tap', async () => {
    open();
    await tap('Use the ready knee plan');
    expect(await screen.findByRole('button', { name: 'Start' })).toBeDefined();
    expect(screen.getAllByRole('listitem')).toHaveLength(9);
    expect(screen.getByText('9 workouts, about 62 min')).toBeDefined();
  });

  it('changes the language at once', async () => {
    open();
    await tap('മലയാളം', 'radio');
    expect(await screen.findByRole('link', { name: 'ആദ്യ വ്യായാമം ഉണ്ടാക്കുക' })).toBeDefined();
    await saveMe({ language: 'en' });
    expect(await screen.findByRole('link', { name: 'Create my first workout' })).toBeDefined();
  });
});

describe('my workouts', () => {
  it('starts with one tap', async () => {
    await add('Wrist curl');
    open();
    await tap('Start');
    expect(coach.startSession).toHaveBeenCalledOnce();
    expect(address()).toBe('/go');
  });

  it('offers to continue a session that was left open', async () => {
    await add('Wrist curl');
    vi.mocked(coach.useOpenSession).mockReturnValue({ name: 'Quad sets', done: 7, target: 20 });
    open();
    await tap('Continue Quad sets 7 of 20');
    expect(coach.continueSession).toHaveBeenCalledOnce();
    expect(address()).toBe('/go');
  });

  it('can start again instead', async () => {
    await add('Wrist curl');
    vi.mocked(coach.useOpenSession).mockReturnValue({ name: 'Quad sets', done: 7, target: 20 });
    open();
    await tap('Start again');
    expect(coach.startSession).toHaveBeenCalledOnce();
    expect(coach.continueSession).not.toHaveBeenCalled();
  });

  it('changes the order', async () => {
    await add('One', 'Two');
    open();
    await tap('Change order');
    await tap('Two: up');
    await waitFor(() => expect(names().map((name) => name.textContent)).toEqual(['Two', 'One']));
    expect(screen.getByRole('button', { name: 'Two: up' }).getAttribute('aria-disabled')).toBe(
      'true',
    );
    await tap('Done');
    expect(await screen.findByRole('link', { name: /Two 20 times, hold 10 s/ })).toBeDefined();
  });
});

describe('ready workouts', () => {
  it('adds one, and all the others', async () => {
    open('/ready');
    await tap('Add Quad Sets');
    const added = await screen.findByRole('button', { name: 'Added: Quad Sets' });
    fireEvent.click(added); // a second tap at the same place finds the same row
    expect(screen.getAllByRole('listitem')).toHaveLength(9);
    await tap('Add all 8');
    await waitFor(() => expect(address()).toBe('/'));
    expect(await screen.findAllByRole('listitem')).toHaveLength(9);
  });

  it('has a deleted knee workout again', async () => {
    await addReady(READY.map((workout) => workout.id));
    open('/ready');
    expect(await screen.findByText('All ready workouts are in your list already.')).toBeDefined();
    await tap('Go to my workouts', 'link');
    await tap(/^Heel Slides/, 'link');
    await tap('Take off my list');
    await waitFor(() => expect(address()).toBe('/'));
    expect(await screen.findByRole('button', { name: 'Undo' })).toBeDefined();
    await tap('Add a workout', 'link');
    await tap('Or choose a ready workout', 'link');
    await tap('Add Heel Slides');
    expect(await screen.findByRole('button', { name: 'Added: Heel Slides' })).toBeDefined();
    expect(await screen.findByRole('link', { name: 'Go to my workouts' })).toBeDefined();
  });
});
