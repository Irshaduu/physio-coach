/** Rare moments in which a change could get lost, stuck, or into the wrong hands. */
import { cleanup, render, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../app';
import { newId } from '../id';
import {
  deleteAccount,
  openPhone,
  readClip,
  STARTING_NUMBERS,
  saveMe,
  saveProgress,
  saveWorkout,
  signIn,
  signOut,
  startDemo,
  startSync,
} from '.';
import { FakeServer } from './fake-server';
import { readList } from './read';
import { db, getSetting, putSetting } from './schema';
import { clearPhone } from './store';
import { meet, sync } from './sync';

let server: FakeServer;
beforeEach(async () => {
  server = new FakeServer();
  await openPhone();
});

const save = (id: string, name: string, photo?: Blob) =>
  saveWorkout({ id, name, description: '', ...STARTING_NUMBERS }, photo);
const add = async (name: string, photo?: Blob) => {
  const id = newId();
  await save(id, name, photo);
  return id;
};
const names = async () => (await readList()).map((entry) => entry.workout.name).sort();
const person = (username: string) => server.people.find((each) => each.me.username === username);
const namesOf = (username: string) =>
  [...(person(username)?.workouts.values() ?? [])].map((each) => each.name).sort();
const hourLater = () => putSetting('bootstrap_at', '2020-01-01T00:00:00Z');
const refuse = (status: number, code: string) => Response.json({ code, detail: '' }, { status });
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** Does something once, while the server works on this question. */
const during = (question: string, work: () => Promise<unknown>) => {
  server.meanwhile = async (asked) => {
    if (asked !== question) return;
    server.meanwhile = null;
    await work();
  };
};

describe('the cookie changes, but its answer is lost', () => {
  it('never sends an account’s changes to the account that was signed in to', async () => {
    server.add('asha');
    server.add('ravi');
    await signIn('ravi', 'right');
    server.loseAnswerTo = 'POST /auth/sign-in'; // with Google it is the same
    await signIn('asha', 'right');
    await add('Of Ravi');
    await sync();
    expect(namesOf('asha')).toEqual([]);
  });

  it('never puts a real person’s workouts into a demo, which is thrown away', async () => {
    await sync();
    server.loseAnswerTo = 'POST /demo';
    expect(await startDemo()).toMatchObject({ code: 'no_internet' });
    await add('Mine');
    await sync();
    await hourLater();
    await sync();
    server.people = []; // a day later
    server.signedIn = null;
    await hourLater();
    await sync();
    expect(await names()).toEqual(['Mine']);
  });
});

describe('saved while the server answers', () => {
  it('is not wiped by signing out', async () => {
    await add('One');
    await saveProgress('ravi', 'right');
    during('POST /auth/sign-out', () => add('Two'));
    await signOut();
    expect([...(await names()), ...namesOf('ravi')]).toContain('Two');
  });

  it('is not wiped by starting the demo', async () => {
    await sync();
    during('POST /demo', () => add('Mine'));
    await startDemo();
    expect(await names()).toContain('Mine');
  });

  it('my new name stays on the phone when the account is made', async () => {
    await add('One');
    await sync();
    during('POST /auth/save', () => saveMe({ name: 'Ravi' }));
    await saveProgress('ravi', 'right');
    await sync();
    expect(person('ravi')?.me.name).toBe('Ravi');
    expect((await getSetting('me'))?.name).toBe('Ravi');
  });

  it('an old refused choice does not come back over the newer one', async () => {
    await add('One');
    await sync();
    await saveMe({ name: 'Refused' });
    server.instead = (question) => (question === 'PATCH /me' ? refuse(422, 'invalid') : null);
    during('PATCH /me', async () => {
      server.instead = null;
      await saveMe({ name: 'Good' });
    });
    await sync();
    expect(person(null as unknown as string)?.me.name).toBe('Good');
    await hourLater();
    await sync();
    expect((await getSetting('me'))?.name).toBe('Good');
    expect(await db.problems.count()).toBe(0);
  });

  it('is sent without waiting for pictures and clips', async () => {
    await saveMe({ language: 'ml' });
    const id = await add('One');
    let answer = () => {};
    during(`GET /workouts/${id}/voice/name`, () => new Promise<void>((done) => (answer = done)));
    const first = sync();
    await waitFor(() => expect(server.asked).toContain(`GET /workouts/${id}/voice/name`));
    await add('Two');
    void sync();
    await wait(200);
    const sent = [...(server.people[0]?.workouts.values() ?? [])].map((each) => each.name);
    answer();
    await first;
    expect(sent).toEqual(['One', 'Two']);
  });

  it('is not lost between two tabs without navigator.locks', async () => {
    const id = await add('Start');
    await sync();
    await save(id, 'Old');
    during(`PUT /workouts/${id}`, async () => {
      server.offline = true;
      await meet(); // the other tab, which has its own line
      server.offline = false;
      await save(id, 'New');
    });
    await sync();
    await sync();
    expect(server.people[0]?.workouts.get(id)?.name).toBe('New');
  });

  it('is sent although the phone had no person yet', async () => {
    server.signedIn = server.add(null); // the cookie outlived the phone's own data
    await clearPhone();
    await add('Mine'); // before openPhone has made the guest
    await openPhone();
    await sync();
    const asked = server.asked.filter((each) => each === 'GET /bootstrap').length;
    expect({ waiting: await db.outbox.count(), asked }).toEqual({ waiting: 0, asked: 2 });
  });
});

describe('who am I', () => {
  it('a guest the server forgot sends everything again, also with nothing waiting', async () => {
    await add('One');
    await sync();
    server.people = [];
    server.signedIn = null;
    await hourLater();
    await sync();
    expect(server.people[0]?.workouts.size).toBe(1);
  });

  it('a forgotten guest also sends a workout whose photo was refused', async () => {
    server.instead = (question) =>
      question.endsWith('/photo') ? refuse(422, 'not_a_photo') : null;
    const id = await add('One', new Blob(['x']));
    await sync();
    expect(server.people[0]?.workouts.has(id)).toBe(true);
    server.people = [];
    server.signedIn = null;
    await add('Two');
    await sync();
    expect(server.people[0]?.workouts.has(id)).toBe(true);
  });

  it('a guest who became Asha’s account never gives what waits to Ravi', async () => {
    server.add('asha');
    server.add('ravi');
    await add('Mine');
    server.loseAnswerTo = 'POST /auth/sign-in';
    await signIn('asha', 'right');
    server.signedIn = null;
    await add('Second');
    await sync();
    expect(await getSetting('signed_out')).toBe(true);
    expect(await signIn('ravi', 'right')).toMatchObject({ code: 'others_waiting' });
    expect(namesOf('ravi')).toEqual([]);
  });

  it('an account that no longer exists can leave the phone', async () => {
    await add('One');
    await saveProgress('ravi', 'right');
    server.loseAnswerTo = 'DELETE /me';
    await deleteAccount();
    await add('Two');
    await sync();
    const again = [await deleteAccount(), await signOut({ drop: true })];
    expect(again.some((outcome) => outcome.ok)).toBe(true);
  });

  it('does not empty the phone while the server still knows this person', async () => {
    await add('One');
    await saveProgress('ravi', 'right');
    server.instead = (question) =>
      question === 'POST /auth/sign-out' ? refuse(403, 'csrf') : null;
    expect(await signOut()).toMatchObject({ ok: false });
    expect(await names()).toEqual(['One']);
  });
});

describe('Malayalam clips', () => {
  it('never keep the old name’s sound for a name the server refused', async () => {
    const id = await add('Old');
    await saveMe({ language: 'ml' });
    server.instead = (question) =>
      question === `PUT /workouts/${id}` ? refuse(422, 'invalid') : null;
    await db.outbox.clear();
    server.signedIn = server.add(null); // the server has 'Old'
    await putSetting('bootstrap_at', new Date().toISOString());
    await save(id, 'New');
    await sync();
    expect(await db.problems.count()).toBe(1);
    expect(await readClip(id, 'name')).toBeNull();
  });

  it('are fetched although three other names cannot be spoken', async () => {
    const ids = [];
    for (const name of ['One', 'Two', 'Three', 'Four']) ids.push(await add(name));
    await saveMe({ language: 'ml' });
    const last = ids.sort().at(-1);
    server.instead = (question) =>
      question.includes('/voice/') && !question.includes(String(last))
        ? refuse(503, 'voice_unavailable')
        : null;
    await sync();
    await sync();
    expect(await db.clips.count()).toBe(1);
  });

  it('are not kept for somebody who has signed out meanwhile', async () => {
    const id = await add('One');
    await saveProgress('ravi', 'right');
    await saveMe({ language: 'ml' });
    during(`GET /workouts/${id}/voice/name`, signOut);
    await sync();
    expect(await db.clips.count()).toBe(0);
  });
});

describe('Sign in opens by itself', () => {
  it('but never over a form that somebody is filling in', async () => {
    history.replaceState(null, '', '/new');
    render(createElement(App));
    await putSetting('signed_out', true);
    await wait(100);
    const now = location.pathname;
    cleanup();
    history.replaceState(null, '', '/');
    expect(now).toBe('/new');
  });
});

// Last, because startSync cannot be stopped.
describe('running by itself', () => {
  it('goes on trying when signing in worked but nothing arrived', async () => {
    server.add('asha');
    await sync();
    const timer = vi.spyOn(globalThis, 'setTimeout');
    server.instead = (question) =>
      question === 'GET /bootstrap' ? refuse(500, 'server_error') : null;
    expect(await signIn('asha', 'right')).toEqual({ ok: true });
    await wait(100);
    expect(timer.mock.calls.filter(([, ms]) => ms === 30_000)).toHaveLength(1);
  });

  it.each([
    ['PUT /workouts', 500, 'server_error'],
    ['PUT /workouts', 429, 'too_many'],
    ['POST /auth/guest', 429, 'too_many'],
    ['POST /auth/guest', 500, 'server_error'],
  ])('waits before it asks again after %s answered %s', async (which, status, code) => {
    server.instead = (question) => (question.startsWith(which) ? refuse(status, code) : null);
    startSync();
    await add('One');
    await wait(1000);
    const asked = server.asked.filter((each) => each.startsWith(which)).length;
    const given_up = await db.problems.count();
    server.instead = null;
    await wait(200);
    expect(asked).toBeLessThan(3);
    expect(given_up).toBe(0);
  });
});
