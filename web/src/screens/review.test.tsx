/** Problems found in the review of the screens. Each test fails until its problem is solved. */
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as coach from '../coach';
import * as phone from '../db';
import type { Cue, Item, RunState } from '../engine';
import { newId } from '../id';
import { ml } from '../text/ml';
import { shrinkPhoto } from '../ui/shrink-photo';
import { address, open, tap, type } from './test-tools';

vi.mock('../coach');
vi.mock('../ui/shrink-photo');
vi.mock('../db', async (original) => ({
  ...(await original<typeof phone>()),
  startDemo: vi.fn(),
}));

const PICTURE = new File(['big'], 'photo.jpg', { type: 'image/jpeg' });
const small = () => new Blob(['small'], { type: 'image/jpeg' });
const choose = () =>
  fireEvent.change(screen.getByLabelText('Choose photo'), { target: { files: [PICTURE] } });
const typedIn = (label: string | RegExp) => screen.getByLabelText<HTMLInputElement>(label).value;

const item = (name: string): Item => ({
  workout_id: name,
  name,
  description: '',
  body_part: null,
  reps: 20,
  hold_seconds: 10,
  rest_seconds: 5,
});
function run(state: Partial<RunState> = {}) {
  const cue: Cue = {
    phase: 'hold',
    item: 0,
    rep: 1,
    second: 3,
    of: 10,
    say: [],
    wait: 'clock',
    counts: false,
  };
  vi.mocked(coach.useRun).mockReturnValue({
    state: {
      status: 'running',
      index: 5,
      done: [0, 0, 0],
      can_go_back: false,
      away: false,
      ...state,
    },
    cue,
    items: ['Curl', 'Stretch', 'Lift'].map(item),
    spoken: '',
    seconds_left: 600,
  });
}

beforeEach(async () => {
  vi.clearAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  vi.mocked(shrinkPhoto).mockResolvedValue(small());
  vi.mocked(coach.useOpenSession).mockReturnValue(null);
  vi.mocked(coach.useRun).mockReturnValue(null);
  await phone.openPhone();
});

describe('nothing typed is lost', () => {
  it('saves what is typed after Create, while the photo is still being made ready', async () => {
    let ready: (photo: Blob) => void = () => {};
    vi.mocked(shrinkPhoto).mockReturnValue(
      new Promise((done) => {
        ready = done;
      }),
    );
    open('/new');
    type('Name', 'Curl');
    choose();
    await tap('Create');
    type(/How to do it/, 'Slowly up');
    ready(small());
    await waitFor(() => expect(address()).toBe('/'));
    await tap(/Curl/, 'link');
    await screen.findByRole('button', { name: 'Save' });
    expect(typedIn(/How to do it/)).toBe('Slowly up');
  });

  it('keeps the photo of a half-filled form, as it keeps the text', async () => {
    const first = open('/new');
    type('Name', 'Curl');
    choose();
    await screen.findByRole('img', { name: 'My photo' });
    first.unmount();
    open('/new');
    expect(typedIn('Name')).toBe('Curl');
    expect(await screen.findByRole('img', { name: 'My photo' })).toBeDefined();
  });

  it('keeps a half-filled form when the app is closed', async () => {
    const first = open('/new');
    type('Name', 'Curl');
    first.unmount();
    sessionStorage.clear(); // closing the app does this
    open('/new');
    await waitFor(() => expect(typedIn('Name')).toBe('Curl'));
  });

  it('saves my name at once when the app goes to the back', async () => {
    open('/me');
    await screen.findByLabelText('My name');
    type('My name', 'Asha');
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    fireEvent(document, new Event('visibilitychange'));
    await act(() => new Promise((done) => setTimeout(done, 200))); // less than the pause in typing
    hidden.mockRestore();
    expect((await phone.readMe())?.name).toBe('Asha');
  });
});

describe('a double tap', () => {
  it('on Skip leaves out one workout, not two', async () => {
    run();
    open('/go');
    const skip = await screen.findByRole('button', { name: 'Skip' });
    fireEvent.click(skip);
    fireEvent.click(skip);
    expect(coach.skip).toHaveBeenCalledOnce();
  });

  it('on Add adds one workout, not also the one that moves up', async () => {
    open('/ready');
    const [first] = await screen.findAllByRole('button', { name: /^Add (?!all)/ });
    const name = first?.getAttribute('aria-label') as string;
    fireEvent.click(first as HTMLElement);
    await waitFor(() => expect(screen.queryByRole('button', { name })).toBeNull());
    fireEvent.click(screen.getAllByRole('button', { name: /^Add (?!all)/ })[0] as HTMLElement);
    await act(() => new Promise((done) => setTimeout(done, 100)));
    expect(await phone.readList()).toHaveLength(1);
  });
});

describe('the session', () => {
  it('can go on from its own screen after a reload', async () => {
    vi.mocked(coach.useOpenSession).mockReturnValue({ name: 'Curl', done: 7, target: 20 });
    open('/go');
    await tap(/Continue/);
    expect(coach.continueSession).toHaveBeenCalledOnce();
  });

  it('does not offer to save when there is nothing to save', async () => {
    run({ status: 'paused' });
    open('/go');
    await tap('Stop');
    await screen.findByText('Stop this session?');
    expect(screen.queryByRole('button', { name: 'End and save' })).toBeNull();
  });
});

describe('what the screens say', () => {
  it('counts two sessions of one morning as the score does: one of two', async () => {
    await phone.saveMe({ daily_goal: 2 });
    for (const minute of [0, 20]) {
      const start = new Date();
      start.setHours(8, minute, 0, 0);
      await phone.saveSession(newId(), {
        started_at: start.toISOString(),
        ended_at: new Date(start.getTime() + 60_000).toISOString(),
        utc_offset_minutes: -start.getTimezoneOffset(),
        status: 'finished',
        daily_goal: 2,
        items: [
          { workout_id: null, name: 'Curl', target_reps: 20, hold_seconds: 10, done_reps: 20 },
        ],
      });
    }
    open('/progress');
    await screen.findByText(/of 2 sessions done/);
    expect(screen.getByText('Today: 50%')).toBeDefined();
    expect(screen.queryByText('2 of 2 sessions done')).toBeNull();
    expect(screen.getByText(/at two of these times/)).toBeDefined();
  });

  it('does not blame the internet when the demo was opened too often', async () => {
    vi.mocked(phone.startDemo).mockResolvedValue({ ok: false, code: 'too_many' });
    open('/demo');
    expect(await screen.findByText('Too many tries. Please wait a few minutes.')).toBeDefined();
  });

  it('has different Malayalam words for removing a photo and changing something', () => {
    expect(ml.remove_photo).not.toContain(ml.change);
  });

  it('has different Malayalam words for undoing a skip and leaving the screen', () => {
    expect(ml.go_back).not.toBe(ml.back);
  });
});
