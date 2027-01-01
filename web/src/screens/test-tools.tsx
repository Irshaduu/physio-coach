/** For the tests of the screens. */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useEffect } from 'react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import type { SessionTotal } from '../api/types';
import { Screens } from '../app';
import { STARTING_NUMBERS, saveSession, saveWorkout, type WorkoutDraft } from '../db';
import { newId } from '../id';
import { EXERCISES, type Exercise } from '../library';

// jsdom knows <dialog>, but not how to open it.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};

let goBack = () => {};

function Address() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    goBack = () => navigate(-1);
  });
  return (
    <>
      <output data-testid="address">{pathname}</output>
      <output data-testid="where">{search}</output>
    </>
  );
}

/** Opens the app at an address, or at one with what the screen before hands over. */
export function open(
  address: string | { pathname: string; search?: string; state?: unknown } = '/',
) {
  const app = () => (
    <MemoryRouter initialEntries={[address]}>
      <Screens />
      <Address />
    </MemoryRouter>
  );
  const shown = render(app());
  /** Asks everything once more, when a test has changed an answer. */
  return { ...shown, askAgain: () => shown.rerender(app()) };
}

export const address = () => screen.getByTestId('address').textContent;
export const where = () => screen.getByTestId('where').textContent;
/** The one of the phone, or of the browser. */
export const backKey = () => act(() => goBack());

/** Taps a button or a link, once it is there. */
export async function tap(
  name: string | RegExp,
  role: 'button' | 'link' | 'radio' | 'switch' = 'button',
) {
  fireEvent.click(await screen.findByRole(role, { name }));
}

/** Types into a field, once it is there. */
export async function type(label: string | RegExp, value: string) {
  fireEvent.change(await screen.findByLabelText(label), { target: { value } });
}

/** The part of the screen that this heading belongs to, once it is there. */
export async function under(heading: string | RegExp) {
  const title = await screen.findByRole('heading', { name: heading });
  return within(title.closest('section') as HTMLElement);
}

/** The value of a fact, a small card with a name and a number. */
export const fact = (name: string) =>
  within(screen.getByText(name).parentElement as HTMLElement).getByRole('definition').textContent;

/** The names in my plan on Home, in their order. */
export async function planned(): Promise<(string | null)[]> {
  const plan = within(await screen.findByRole('region', { name: 'My plan' }));
  const cards = plan.getAllByRole('listitem');
  return cards.map((card) => within(card).getByRole('strong').textContent);
}

/** An exercise of the library, by the name of its picture. */
export const ready = (slug: string) => EXERCISES.find((each) => each.slug === slug) as Exercise;

/** Puts somebody's own exercise into the plan, and gives back its ID. */
export async function own(name: string, more: Partial<WorkoutDraft> = {}, photo?: Blob) {
  const id = newId();
  await saveWorkout({ id, name, description: '', ...STARTING_NUMBERS, ...more }, photo);
  return id;
}

/** A session so many days ago, at an hour of the phone's own clock, with so many of 20 times. */
export async function session(daysAgo: number, done: number, { hour = 8, goal = 1 } = {}) {
  const start = new Date();
  start.setDate(start.getDate() - daysAgo);
  start.setHours(hour, 0, 0, 0);
  await saveSession(newId(), {
    started_at: start.toISOString(),
    ended_at: new Date(start.getTime() + 60_000).toISOString(),
    utc_offset_minutes: -start.getTimezoneOffset(),
    status: 'finished',
    daily_goal: goal as SessionTotal['daily_goal'],
    items: [{ workout_id: null, name: 'Curl', target_reps: 20, hold_seconds: 10, done_reps: done }],
  });
}

/** The names on the cards, from the top. */
export const cards = () =>
  [...document.querySelectorAll('a[href^="/exercises/"] strong')].map((name) => name.textContent);
