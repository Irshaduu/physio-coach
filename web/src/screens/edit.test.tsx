import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addReady,
  LIMITS,
  openPhone,
  READY,
  STARTING_NUMBERS,
  saveWorkout,
  type WorkoutDraft,
} from '../db';
import { shrinkPhoto } from '../ui/shrink-photo';
import { address, open, tap, type } from './test-tools';

vi.mock('../ui/shrink-photo');

const PICTURE = new File(['big'], 'photo.jpg', { type: 'image/jpeg' });
const small = () => new Blob(['small'], { type: 'image/jpeg' });
const mine: WorkoutDraft = {
  id: '6f1c2f4e-0000-4000-8000-000000000001',
  name: 'Wrist curl',
  description: 'Slowly',
  ...STARTING_NUMBERS,
};
const choose = (label = 'Choose photo') =>
  fireEvent.change(screen.getByLabelText(label), { target: { files: [PICTURE] } });
const name = () => screen.getByLabelText<HTMLInputElement>('Name').value;

beforeEach(async () => {
  sessionStorage.clear();
  vi.mocked(shrinkPhoto).mockResolvedValue(small());
  await openPhone();
});

describe('a new workout', () => {
  it('needs only a name', async () => {
    open('/new');
    await tap('Create');
    expect(screen.getByRole('alert').textContent).toBe('Give it a name first.');
    expect(document.activeElement).toBe(screen.getByLabelText('Name'));
    type('Name', 'Wrist curl');
    expect(screen.queryByRole('alert')).toBeNull();
    await tap('Create');
    expect(
      await screen.findByRole('link', { name: /Wrist curl 20 times, hold 10 s/ }),
    ).toBeDefined();
    expect(address()).toBe('/');
  });

  it('is made once, also after a double tap', async () => {
    open('/new');
    type('Name', 'Wrist curl');
    const create = screen.getByRole('button', { name: 'Create' });
    fireEvent.click(create);
    fireEvent.click(create);
    expect(await screen.findAllByRole('listitem')).toHaveLength(1);
  });

  it('is not made by the Enter key of the name', async () => {
    open('/new');
    type('Name', 'Wrist curl');
    fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Enter' });
    expect(document.activeElement).toBe(screen.getByLabelText(/How to do it/));
    expect(address()).toBe('/new');
  });

  it('takes its own numbers', async () => {
    open('/new');
    type('Name', 'Wrist curl');
    await tap('Change the numbers');
    type('Times', '8');
    await tap('Hold, seconds: less');
    await tap('Create');
    expect(await screen.findByText('8 times, hold 9 s')).toBeDefined();
  });

  it('keeps what was typed when the phone closes the browser, or on the way back', async () => {
    const first = open('/new');
    type('Name', 'Wrist curl');
    first.unmount();
    const second = open('/new');
    expect(name()).toBe('Wrist curl');
    await tap('Create');
    await waitFor(() => expect(address()).toBe('/'));
    second.unmount();
    open('/new');
    expect(name()).toBe('');
  });
});

describe('the photo', () => {
  it('is made smaller and shown', async () => {
    open('/new');
    type('Name', 'Wrist curl');
    choose('Take photo');
    expect(await screen.findByRole('img', { name: 'My photo' })).toBeDefined();
    await tap('Create');
    await waitFor(() => expect(address()).toBe('/'));
    expect(shrinkPhoto).toHaveBeenCalledWith(PICTURE);
    await tap(/Wrist curl/, 'link');
    expect(await screen.findByRole('img', { name: 'My photo' })).toBeDefined();
    await tap('Remove photo');
    expect(screen.getByLabelText('Take photo')).toBeDefined();
  });

  it('keeps the text when it cannot be read', async () => {
    vi.mocked(shrinkPhoto).mockRejectedValue(new Error('not a picture'));
    open('/new');
    type('Name', 'Wrist curl');
    choose();
    expect(await screen.findByText(/This photo cannot be used/)).toBeDefined();
    expect(name()).toBe('Wrist curl');
    await tap('Create'); // goes on without it
    await waitFor(() => expect(address()).toBe('/'));
  });

  it('is waited for when Create comes first', async () => {
    let ready: (photo: Blob) => void = () => {};
    vi.mocked(shrinkPhoto).mockReturnValue(
      new Promise((done) => {
        ready = done;
      }),
    );
    open('/new');
    type('Name', 'Wrist curl');
    choose();
    await tap('Create');
    expect(await screen.findByText('Getting the photo ready')).toBeDefined();
    expect(address()).toBe('/new');
    ready(small());
    await waitFor(() => expect(address()).toBe('/'));
    await tap(/Wrist curl/, 'link');
    expect(await screen.findByRole('img', { name: 'My photo' })).toBeDefined();
  });
});

describe('changing a workout', () => {
  it('saves the new text', async () => {
    await saveWorkout(mine);
    open(`/workouts/${mine.id}`);
    await screen.findByRole('button', { name: 'Save' });
    type('Name', 'Arm curl');
    await tap('Save');
    expect(await screen.findByRole('link', { name: /Arm curl/ })).toBeDefined();
  });

  it('leaves it as it was when going back', async () => {
    await saveWorkout(mine);
    open(`/workouts/${mine.id}`);
    await screen.findByRole('button', { name: 'Save' });
    type('Name', 'Arm curl');
    await tap('Back');
    await tap(/Wrist curl/, 'link');
    await screen.findByRole('button', { name: 'Save' });
    expect(name()).toBe('Wrist curl');
  });

  it('can be deleted, and brought back', async () => {
    await saveWorkout(mine);
    open(`/workouts/${mine.id}`);
    await tap('Delete this workout');
    expect(await screen.findByText('"Wrist curl" is off your list')).toBeDefined();
    // It was the only one, so the first-time screen comes, with a message of its own.
    await screen.findByRole('heading', { name: 'It counts out loud. You just move.' });
    await tap('Undo');
    expect(await screen.findByRole('link', { name: /Wrist curl/ })).toBeDefined();
  });

  it('changes only the numbers of a ready-made one', async () => {
    await addReady([READY[0]?.id as string]);
    open(`/workouts/${READY[0]?.id}`);
    expect(await screen.findByRole('heading', { name: 'Quad Sets' })).toBeDefined();
    expect(screen.queryByLabelText('Name')).toBeNull();
    type('Times', String(LIMITS.reps.max + 1));
    await tap('Save');
    expect(await screen.findByText('50 times, hold 10 s')).toBeDefined();
  });

  it('says so when it is not in the list', async () => {
    open('/workouts/unknown');
    expect(await screen.findByText('This workout is not in your list any more.')).toBeDefined();
  });
});
