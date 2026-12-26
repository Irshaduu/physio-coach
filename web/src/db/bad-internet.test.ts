import { beforeEach, describe, expect, it } from 'vitest';
import { newId } from '../id';
import {
  deleteAccount,
  openPhone,
  STARTING_NUMBERS,
  saveProgress,
  saveSession,
  saveWorkout,
  signIn,
  signOut,
} from '.';
import { FakeServer } from './fake-server';
import { db } from './schema';
import { sync } from './sync';

let server: FakeServer;
beforeEach(async () => {
  server = new FakeServer();
  await openPhone();
  await saveWorkout({ id: newId(), name: 'Wrist curl', description: '', ...STARTING_NUMBERS });
  await saveProgress('ravi', 'right');
});

const down = () => new Response('<h1>Bad gateway</h1>', { status: 502 });
const train = () =>
  saveSession(newId(), {
    started_at: '2026-12-26T07:30:00Z',
    ended_at: '2026-12-26T07:40:00Z',
    utc_offset_minutes: 330,
    status: 'finished',
    daily_goal: 1,
    items: [{ workout_id: null, name: 'Curl', target_reps: 20, hold_seconds: 10, done_reps: 20 }],
  });
const sessionsOnline = () => server.people[0]?.sessions.size;

describe('a server that was down', () => {
  it('gets the session although its first answer after that is an error too', async () => {
    await train();
    server.instead = down;
    for (let time = 0; time < 10; time++) await sync();
    let answers = 0;
    server.instead = () => (++answers === 1 ? down() : null); // it is just waking up
    await sync();
    await sync();
    expect(await db.problems.count()).toBe(0);
    expect(sessionsOnline()).toBe(1);
  });
});

describe('a session the server refused exists only on this phone', () => {
  beforeEach(async () => {
    await train();
    server.instead = (question) => (question.startsWith('PUT /sessions') ? down() : null);
    for (let time = 0; time < 5; time++) await sync();
    expect(await db.problems.count()).toBe(1);
  });

  it('so signing out asks before it is thrown away', async () => {
    expect(await signOut()).toMatchObject({ ok: false, code: 'not_sent' });
    expect(await db.sessions.count()).toBe(1);
  });

  it('so somebody else signing in does not throw it away without a question', async () => {
    server.add('asha');
    server.signedIn = null;
    await db.settings.put({ key: 'signed_out', value: true });
    expect(await signIn('asha', 'right')).toMatchObject({ ok: false, code: 'others_waiting' });
    expect(await db.sessions.count()).toBe(1);
  });
});

describe('deleting the account', () => {
  it('is done after a second try when the first answer was lost', async () => {
    server.loseAnswerTo = 'DELETE /me';
    expect(await deleteAccount()).toMatchObject({ code: 'no_internet' });
    expect(server.people).toEqual([]);
    expect(await deleteAccount()).toEqual({ ok: true });
    expect(await db.workouts.count()).toBe(0);
  });
});
