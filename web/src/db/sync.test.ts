import { beforeEach, describe, expect, it } from 'vitest';
import { newId } from '../id';
import {
  addReady,
  deleteWorkout,
  dismissProblem,
  openPhone,
  READY,
  STARTING_NUMBERS,
  saveMe,
  saveSession,
  saveWorkout,
  undoDelete,
} from '.';
import { FakeServer } from './fake-server';
import { readList } from './read';
import { db, getSetting, putSetting } from './schema';
import { sync } from './sync';
import { finishDeletes } from './workouts';

let server: FakeServer;
beforeEach(async () => {
  server = new FakeServer();
  await openPhone();
});

const add = async (name = 'Wrist curl', photo?: Blob) => {
  const id = newId();
  await saveWorkout({ id, name, description: '', ...STARTING_NUMBERS }, photo);
  return id;
};
const train = async () => {
  const item = { workout_id: null, name: 'Curl', target_reps: 20, hold_seconds: 10, done_reps: 7 };
  const id = newId();
  await saveSession(id, {
    started_at: '2026-12-26T07:30:00Z',
    ended_at: '2026-12-26T07:40:00Z',
    utc_offset_minutes: 330,
    status: 'stopped',
    daily_goal: 1,
    items: [item],
  });
  return id;
};
const names = async () => (await readList()).map((entry) => entry.workout.name);
const kinds = async () => (await db.outbox.toArray()).map((row) => row.change.kind);
const hourLater = () => putSetting('bootstrap_at', '2020-01-01T00:00:00Z');
const theirs = () =>
  [...(server.people[0]?.workouts.values() ?? [])].map((each) => each.name).sort();

describe('a new person', () => {
  it('does not bother the server until there is something to keep', async () => {
    await sync();
    await sync();
    expect(server.asked).toEqual(['GET /bootstrap']);
    expect(server.people).toEqual([]);
  });

  it('becomes a guest there with the first workout, and everything arrives once', async () => {
    await add('One', new Blob(['x'], { type: 'image/jpeg' }));
    await train();
    await sync();
    expect(server.people).toHaveLength(1);
    expect(theirs()).toEqual(['One']);
    expect(server.people[0]?.sessions.size).toBe(1);
    expect(await kinds()).toEqual([]);
    expect((await db.photos.toArray())[0]?.photo_url).toContain('?v=1');
    expect((await readList())[0]?.photo).toMatch(/^blob:/);
  });

  it('sends the part of the body with the very first workout, too', async () => {
    const id = newId();
    await saveWorkout({
      ...{ id, name: 'Wrist curl', description: '', body_part: 'hand' },
      ...STARTING_NUMBERS,
    });
    await sync();
    expect(server.people[0]?.workouts.get(id)?.body_part).toBe('hand');
  });

  it('asks nothing when nothing waits', async () => {
    await add();
    await sync();
    server.asked = [];
    await sync();
    expect(server.asked).toEqual([]);
  });

  it('sends a whole session as one question', async () => {
    await add();
    await sync();
    server.changes();
    const id = await train();
    await sync();
    expect(server.asked).toEqual([`PUT /sessions/${id}`]);
  });
});

describe('bad internet', () => {
  it('keeps everything until it is back', async () => {
    server.offline = true;
    await add();
    await sync();
    expect(await kinds()).toEqual(['workout', 'list']);
    server.offline = false;
    await sync();
    expect(await kinds()).toEqual([]);
    expect(theirs()).toEqual(['Wrist curl']);
  });

  it.each(['POST /auth/guest', 'PUT /list', 'GET /bootstrap'])(
    'loses and doubles nothing when the answer to %s is lost',
    async (question) => {
      server.loseAnswerTo = question;
      await add('One');
      await sync();
      await add('Two');
      await sync();
      await sync();
      expect(server.people).toHaveLength(1);
      expect(theirs()).toEqual(['One', 'Two']);
      expect(await names()).toEqual(['One', 'Two']);
      expect(await kinds()).toEqual([]);
    },
  );

  it('does not take a hotel’s sign-in page for an answer', async () => {
    server.instead = () =>
      new Response('<h1>Wi-Fi</h1>', { headers: { 'Content-Type': 'text/html' } });
    await add();
    await sync();
    expect(await kinds()).toEqual(['workout', 'list']);
    expect(await db.problems.count()).toBe(0);
  });

  it('sends again what was on its way when the app was closed, the newest version only', async () => {
    const id = await add('Old');
    await db.outbox.toCollection().modify({ sending: 1 });
    await saveWorkout({ id, name: 'New', description: '', ...STARTING_NUMBERS });
    await sync();
    expect(theirs()).toEqual(['New']);
    expect(server.changes().filter((each) => each.startsWith('PUT /workouts'))).toHaveLength(1);
  });
});

describe('order', () => {
  it('sends the list after every workout it names', async () => {
    await add('One');
    await add('Two');
    await sync();
    expect(server.changes().map((each) => each.split('/')[1])).toEqual([
      'auth',
      'me',
      'workouts',
      'workouts',
      'list',
    ]);
    expect(server.people[0]?.list).toHaveLength(2);
  });

  it('keeps what is saved while an old answer is on its way', async () => {
    await add('One');
    await sync();
    await hourLater();
    server.meanwhile = async (question) => {
      if (question !== 'GET /bootstrap') return;
      server.meanwhile = null;
      await add('Two');
    };
    await sync();
    expect(await names()).toEqual(['One', 'Two']);
    expect(theirs()).toEqual(['One', 'Two']);
  });
});

describe('refused changes', () => {
  it('do not block the rest, and stay on the phone', async () => {
    const bad = await add('Bad');
    await add('Good');
    server.instead = (question) =>
      question === `PUT /workouts/${bad}`
        ? Response.json({ code: 'not_found', detail: '' }, { status: 404 })
        : null;
    await sync();
    expect(theirs()).toEqual(['Good']);
    const [problem] = await db.problems.toArray();
    expect(problem).toMatchObject({ name: 'Bad', code: 'not_found' });

    await dismissProblem(problem?.seq ?? 0);
    await hourLater();
    await sync();
    expect((await names()).sort()).toEqual(['Bad', 'Good']);
  });

  it('are tried again when the workout is saved again', async () => {
    const id = await add('Too much');
    server.instead = (question) =>
      question.startsWith('PUT /workouts')
        ? Response.json({ code: 'invalid', detail: '' }, { status: 422 })
        : null;
    await sync();
    server.instead = null;
    await saveWorkout({ id, name: 'Fine', description: '', ...STARTING_NUMBERS });
    await sync();
    expect(theirs()).toEqual(['Fine']);
    expect(await db.problems.count()).toBe(0);
  });

  const broken = () => Response.json({ code: 'server_error', detail: '' }, { status: 500 });

  it('are given up after five server errors, if the server works otherwise', async () => {
    await add('Good');
    await sync();
    await add('Poison');
    server.instead = (question) => (question.startsWith('PUT /workouts') ? broken() : null);
    for (let time = 0; time < 5; time++) await sync();
    expect((await db.problems.toArray()).map((row) => row.change.kind)).toEqual(['workout']);
    expect(await kinds()).toEqual([]);
  });

  it('wait for as long as it takes when the whole server is down', async () => {
    await add();
    await sync();
    await add('Two');
    server.instead = broken;
    for (let time = 0; time < 8; time++) await sync();
    expect(await db.problems.count()).toBe(0);
    server.instead = null;
    await sync();
    expect(theirs()).toEqual(['Two', 'Wrist curl']);
  });
});

describe('deleting', () => {
  it('reaches the server only after Undo is over', async () => {
    const id = await add();
    await sync();
    await deleteWorkout(id);
    await hourLater();
    await sync();
    expect(await names()).toEqual([]); // still hidden, although the server has it
    await undoDelete(id);
    expect(await names()).toEqual(['Wrist curl']);
    await deleteWorkout(id);
    await finishDeletes();
    await sync();
    expect(theirs()).toEqual([]);
  });
});

describe('who am I', () => {
  it('a guest whose cookie is gone signs in again by itself', async () => {
    await add('One');
    await sync();
    server.signedIn = null;
    await add('Two');
    await sync();
    expect(server.people).toHaveLength(1);
    expect(theirs()).toEqual(['One', 'Two']);
  });

  it.each([null, 'POST /auth/guest'])(
    'a forgotten guest sends everything again (%s lost)',
    async (lost) => {
      await add('One', new Blob(['x']));
      await train();
      await sync();
      server.people = [];
      server.signedIn = null;
      server.loseAnswerTo = lost;
      await add('Two');
      await sync();
      await sync();
      expect(theirs()).toEqual(['One', 'Two']);
      const one = [...(server.people[0]?.workouts.values() ?? [])].find(
        ({ name }) => name === 'One',
      );
      expect(one?.photo_url).toBeTruthy();
      expect(server.people[0]?.sessions.size).toBe(1);
      expect(await names()).toEqual(['One', 'Two']);
    },
  );

  it('a phone that lost its own data gets it back', async () => {
    await add('One', new Blob(['x']));
    await sync();
    const before = await getSetting('guest');
    await Promise.all(db.tables.map((table) => table.clear()));
    await openPhone();
    await sync();
    expect(await names()).toEqual(['One']);
    expect((await readList())[0]?.photo).toMatch(/^blob:/);
    const now = await getSetting('guest');
    expect(now?.id).not.toBe(before?.id);
    expect(server.people[0]?.guest_id).toBe(now?.id);
  });

  it('an account that is signed out keeps its data and what waits, and asks for the password', async () => {
    await add('One');
    await sync();
    Object.assign(server.people[0]?.me ?? {}, { username: 'asha', is_guest: false });
    await hourLater();
    await sync();
    expect((await getSetting('me'))?.username).toBe('asha');
    server.signedIn = null;
    await add('Two');
    await sync();
    expect(await getSetting('signed_out')).toBe(true);
    expect(await names()).toEqual(['One', 'Two']);
    expect(await kinds()).toEqual(['workout', 'list']);
  });
});

describe('Malayalam clips', () => {
  it('are fetched for my own workouts and my name, and again after a change', async () => {
    const id = await add('ഒന്ന്');
    await addReady([READY[0]?.id ?? '']);
    await sync();
    expect(await db.clips.count()).toBe(0); // English is the phone's own voice
    await saveMe({ language: 'ml', name: 'ആശ' });
    await sync();
    expect((await db.clips.toArray()).map(({ part, text }) => [part, text]).sort()).toEqual([
      ['name', 'ഒന്ന്'],
      ['person', 'ആശ'],
    ]);
    await saveWorkout({ id, name: 'രണ്ട്', description: '', ...STARTING_NUMBERS });
    await sync();
    expect((await db.clips.get([id, 'name']))?.text).toBe('രണ്ട്');
  });
});
