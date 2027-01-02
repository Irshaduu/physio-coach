import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addReady,
  goOnAsGuest,
  LIMITS,
  openPhone,
  readDraft,
  readList,
  STARTING_NUMBERS,
  saveMe,
  saveWorkout,
  type WorkoutDraft,
} from '../db';
import { BODY_PARTS } from '../library';
import { nameOf } from '../text';
import { screens as ml } from '../text/ml/screens';
import { shrinkPhoto } from '../ui/shrink-photo';
import { address, open, planned, ready, tap, type } from './test-tools';

vi.mock('../ui/shrink-photo');

const PICTURE = new File(['big'], 'photo.jpg', { type: 'image/jpeg' });
const small = () => new Blob(['small'], { type: 'image/jpeg' });
const mine: WorkoutDraft = {
  id: '6f1c2f4e-0000-4000-8000-000000000001',
  name: 'Wrist curl',
  description: 'Slowly',
  ...STARTING_NUMBERS,
};
const choose = async (label = 'Choose a photo') =>
  fireEvent.change(await screen.findByLabelText(label), { target: { files: [PICTURE] } });
const typed = async (label: string | RegExp = 'Name') =>
  (await screen.findByLabelText<HTMLInputElement>(label)).value;
/** The parts of the body that are chosen. */
const chosen = () =>
  BODY_PARTS.filter(
    ({ name }) => screen.getByRole('button', { name }).getAttribute('aria-pressed') === 'true',
  ).map(({ id }) => id);

beforeEach(async () => {
  vi.mocked(shrinkPhoto).mockResolvedValue(small());
  await openPhone();
});

describe('a new exercise', () => {
  it('needs only a name', async () => {
    open('/new');
    await tap('Create');
    expect(screen.getByRole('alert').textContent).toBe('Give it a name first.');
    expect(document.activeElement).toBe(screen.getByLabelText('Name'));
    await type('Name', 'Wrist curl');
    expect(screen.queryByRole('alert')).toBeNull();
    await tap('Create');
    expect(
      await screen.findByRole('link', { name: 'Wrist curl 10 times, hold 5\u00a0s' }),
    ).toBeDefined();
    expect(address()).toBe('/');
  });

  it('is made once, also after a double tap', async () => {
    open('/new');
    await type('Name', 'Wrist curl');
    const create = screen.getByRole('button', { name: 'Create' });
    fireEvent.click(create);
    fireEvent.click(create);
    await waitFor(async () => expect(await planned()).toEqual(['Wrist curl']));
  });

  it('is not made by the Enter key of the name', async () => {
    open('/new');
    await type('Name', 'Wrist curl');
    fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Enter' });
    expect(document.activeElement).toBe(screen.getByLabelText(/How to do it/));
    expect(address()).toBe('/new');
  });

  it('takes its own numbers, also for both sides', async () => {
    open('/new');
    await type('Name', 'Wrist curl');
    await type('Times', '8');
    await tap('Hold: less');
    await tap('Rest in between: more');
    await tap(/^Both sides/, 'switch');
    await tap('Create');
    expect(await screen.findAllByText('8 times each side, hold 4 s')).toHaveLength(2);
    expect(await readList()).toMatchObject([{ rest_seconds: STARTING_NUMBERS.rest_seconds + 1 }]);
  });

  it('can belong to one part of the body, or to none', async () => {
    open('/new');
    await type('Name', 'Leg raise');
    expect(chosen()).toEqual([]);
    await tap('Hip');
    await tap('Knee');
    expect(chosen()).toEqual(['knee']);
    await tap('Create');
    await tap(/^Leg raise/, 'link');
    await screen.findByRole('button', { name: 'Save' });
    expect(chosen()).toEqual(['knee']);
    await tap('Knee'); // a second tap takes it away again
    expect(chosen()).toEqual([]);
    await tap('Save');
    await waitFor(async () =>
      expect(await readList()).toMatchObject([{ workout: { name: 'Leg raise', body_part: null } }]),
    );
  });

  it('is in sight in my plan, wherever somebody came from', async () => {
    // jsdom has no layout: the new one is far to the right.
    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.textContent?.includes('Wrist curl') ? 500 : 20;
    });
    await addReady(['neck-turn', 'chin-tuck'].map((slug) => ready(slug).id));
    open('/exercises?part=hip');
    await tap('Make my own exercise', 'link');
    await type('Name', 'Wrist curl');
    await tap('Create');
    await waitFor(async () => expect(await planned()).toHaveLength(3));
    expect(address()).toBe('/');
    const row = screen.getByRole('region', { name: 'My plan' }).querySelector('ol');
    await waitFor(() => expect(row?.scrollLeft).toBe(480));
  });

  it('keeps what was typed when the app is closed, or on the way back', async () => {
    const both = () => screen.getByRole<HTMLInputElement>('switch', { name: /^Both sides/ });
    const first = open('/new');
    await type('Name', 'Wrist curl');
    await tap('Knee');
    fireEvent.click(both());
    first.unmount();
    const second = open('/new');
    expect(await typed()).toBe('Wrist curl');
    expect(chosen()).toEqual(['knee']);
    expect(both().checked).toBe(true);
    await tap('Create');
    await waitFor(() => expect(address()).toBe('/'));
    second.unmount();
    open('/new');
    expect(await typed()).toBe('');
    expect(chosen()).toEqual([]);
    expect(both().checked).toBe(false);
  });

  it('names the parts of the body in Malayalam', async () => {
    await saveMe({ language: 'ml' });
    open('/new');
    await screen.findByRole('heading', { name: ml.title_new });
    for (const part of BODY_PARTS) {
      expect(screen.getByRole('button', { name: nameOf(part, 'ml') })).toBeDefined();
    }
  });
});

describe('the photo', () => {
  it('is made smaller and shown', async () => {
    open('/new');
    await type('Name', 'Wrist curl');
    await choose('Take a photo');
    expect(await screen.findByRole('img', { name: 'My photo' })).toBeDefined();
    await tap('Create');
    await waitFor(() => expect(address()).toBe('/'));
    expect(shrinkPhoto).toHaveBeenCalledWith(PICTURE);
    await tap(/Wrist curl/, 'link');
    expect(await screen.findByRole('img', { name: 'My photo' })).toBeDefined();
    await tap('Remove the photo');
    expect(screen.getByLabelText('Take a photo')).toBeDefined();
  });

  it('keeps the text when it cannot be read', async () => {
    vi.mocked(shrinkPhoto).mockRejectedValue(new Error('not a picture'));
    open('/new');
    await type('Name', 'Wrist curl');
    await choose();
    expect(await screen.findByText(/This photo cannot be used/)).toBeDefined();
    expect(await typed()).toBe('Wrist curl');
    await tap('Create'); // goes on without it
    await waitFor(() => expect(address()).toBe('/'));
  });

  it('is kept with a half-filled form', async () => {
    const first = open('/new');
    await type('Name', 'Wrist curl');
    await choose();
    await screen.findByRole('img', { name: 'My photo' });
    first.unmount();
    open('/new');
    expect(await typed()).toBe('Wrist curl');
    expect(await screen.findByRole('img', { name: 'My photo' })).toBeDefined();
    await tap('Create');
    await waitFor(() => expect(address()).toBe('/'));
    expect((await readList())[0]?.photo).toMatch(/^blob:/);
  });

  it('is waited for when Create comes first', async () => {
    let arrive: (photo: Blob) => void = () => {};
    vi.mocked(shrinkPhoto).mockReturnValue(
      new Promise((done) => {
        arrive = done;
      }),
    );
    open('/new');
    await type('Name', 'Wrist curl');
    await choose();
    await tap('Create');
    expect(await screen.findByText('Getting the photo ready')).toBeDefined();
    expect(address()).toBe('/new');
    await type(/How to do it/, 'Slowly up'); // typed after Create, and saved all the same
    arrive(small());
    await waitFor(() => expect(address()).toBe('/'));
    await tap(/Wrist curl/, 'link');
    expect(await screen.findByRole('img', { name: 'My photo' })).toBeDefined();
    expect(await typed(/How to do it/)).toBe('Slowly up');
  });
});

describe('changing an exercise', () => {
  it('saves the new text', async () => {
    await saveWorkout(mine);
    open(`/workouts/${mine.id}`);
    await screen.findByRole('button', { name: 'Save' });
    await type('Name', 'Arm curl');
    await tap('Save');
    expect(await screen.findByRole('link', { name: /Arm curl/ })).toBeDefined();
  });

  it('takes new numbers over at once, but not a name that is still being typed', async () => {
    await saveWorkout(mine);
    open(`/workouts/${mine.id}`);
    await type('Name', 'Arm');
    await type('Times', '15');
    await tap(/^Both sides/, 'switch');
    const now = { workout: { name: 'Wrist curl' }, reps: 15, both_sides: true };
    await waitFor(async () => expect(await readList()).toMatchObject([now]));
    await tap('Back');
    expect(await screen.findAllByText(/^15 times each side/)).not.toEqual([]);
  });

  it('keeps what was changed and not saved, also when going back', async () => {
    await saveWorkout(mine);
    open(`/workouts/${mine.id}`);
    await type('Name', 'Arm curl');
    await tap('Back');
    await tap(/Wrist curl/, 'link');
    expect(await typed()).toBe('Arm curl');
    await tap('Save');
    await tap(/Arm curl/, 'link');
    expect(await typed()).toBe('Arm curl');
    expect(await readDraft(mine.id)).toBeNull();
  });

  it('begins with the numbers of now, also when its name was left half-typed', async () => {
    await saveWorkout(mine);
    const first = open(`/workouts/${mine.id}`);
    await type('Name', 'Arm curl');
    await tap('Times: more');
    const reps = async () => (await readList())[0]?.reps;
    await waitFor(async () => expect(await reps()).toBe(STARTING_NUMBERS.reps + 1));
    first.unmount();
    await saveWorkout({ ...mine, reps: 15 }); // on the laptop
    open(`/workouts/${mine.id}`);
    expect([await typed(), await typed('Times')]).toEqual(['Arm curl', '15']);
    await tap('Save');
    await waitFor(() => expect(address()).toBe('/'));
    expect(await readList()).toMatchObject([{ workout: { name: 'Arm curl' }, reps: 15 }]);
  });

  it('keeps nothing when only its numbers were changed: they count at once', async () => {
    await saveWorkout(mine);
    open(`/workouts/${mine.id}`);
    await tap('Times: more');
    await waitFor(async () => expect(await readList()).toMatchObject([{ reps: 11 }]));
    expect(await readDraft(mine.id)).toBeNull();
  });

  it('can be deleted, and brought back', async () => {
    await goOnAsGuest();
    await saveWorkout(mine);
    open(`/workouts/${mine.id}`);
    await tap('Delete this exercise');
    expect(screen.getByRole('dialog', { name: 'Delete "Wrist curl"?' })).toBeDefined();
    await tap('Keep it');
    expect(screen.queryByRole('dialog')).toBeNull();
    await tap('Delete this exercise');
    await tap('Yes, delete');
    expect(await screen.findByText('Deleted: "Wrist curl"')).toBeDefined();
    // It was the only one, so Home is empty, with a message of its own.
    await screen.findByRole('heading', { name: 'Choose your first exercises' });
    await tap('Undo');
    expect(await screen.findByRole('link', { name: /Wrist curl/ })).toBeDefined();
  });

  it('is only about the numbers of a ready-made one, which has its own screen', async () => {
    const chin = ready('chin-tuck');
    await addReady([chin.id]);
    open(`/workouts/${chin.id}`);
    expect(await screen.findByRole('heading', { level: 1, name: chin.name })).toBeDefined();
    expect(address()).toBe(`/exercises/${chin.id}`);
    expect(screen.queryByLabelText('Name')).toBeNull();
    await type('Times', String(LIMITS.reps.max + 1));
    await waitFor(async () => expect(await readList()).toMatchObject([{ reps: 50 }]));
  });

  it('says so when it is not in the plan', async () => {
    open('/workouts/unknown');
    expect(await screen.findByText('This exercise is not in your plan any more.')).toBeDefined();
    await tap('Go to Home', 'link');
    expect(address()).toBe('/');
  });
});
