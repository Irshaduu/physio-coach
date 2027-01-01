import { beforeEach, describe, expect, it } from 'vitest';
import { newId } from '../id';
import { keep } from '../text/texts';
import {
  askJessie,
  deleteAccount,
  leaveDemo,
  openPhone,
  readPhoneId,
  STARTING_NUMBERS,
  saveMe,
  saveProgress,
  saveRun,
  saveSettings,
  saveWorkout,
  signIn,
  signOut,
  startDemo,
  watchMe,
  withGoogle,
} from '.';
import { FakeServer } from './fake-server';
import { readList } from './read';
import { db, getSetting, putSetting } from './schema';
import { sync } from './sync';

let server: FakeServer;
beforeEach(async () => {
  server = new FakeServer();
  await openPhone();
});

const add = (name: string) =>
  saveWorkout({ id: newId(), name, description: '', ...STARTING_NUMBERS });
const names = async () => (await readList()).map((entry) => entry.workout.name).sort();
const me = () => getSetting('me');
const nobody = { username: null, is_guest: true, is_demo: false };

/** Asha has an account with one workout, made on another phone. */
function asha() {
  const person = server.add('asha');
  const id = newId();
  person.workouts.set(id, {
    ...{ id, mine: true, name: 'Hers', description: '' },
    ...{ body_part: null, photo_url: null, suggested: null },
  });
  person.list.push({ workout_id: id, ...STARTING_NUMBERS });
  return person;
}

describe('saving my progress', () => {
  it('turns the guest into an account, with everything', async () => {
    await add('Mine');
    expect(await saveProgress('ravi', 'right')).toEqual({ ok: true });
    expect(await me()).toMatchObject({ username: 'ravi', is_guest: false });
    expect(server.people).toHaveLength(1);
    expect(server.people[0]?.workouts.size).toBe(1);
  });

  it('works for somebody the server has never met', async () => {
    await sync();
    expect(await saveProgress('ravi', 'right')).toEqual({ ok: true });
  });

  it('says so without internet, and can be tried again', async () => {
    await add('Mine');
    server.offline = true;
    expect(await saveProgress('ravi', 'right')).toMatchObject({ ok: false, code: 'no_internet' });
    server.offline = false;
    server.loseAnswerTo = 'POST /auth/save';
    expect(await saveProgress('ravi', 'right')).toMatchObject({ ok: false, code: 'no_internet' });
    expect(await saveProgress('ravi', 'right')).toEqual({ ok: true });
    expect(await names()).toEqual(['Mine']);
  });
});

describe('signing in', () => {
  it('takes along what the guest made, also what was still waiting', async () => {
    asha();
    await add('Mine');
    expect(await signIn('asha', 'right')).toEqual({ ok: true });
    expect(await names()).toEqual(['Hers', 'Mine']);
    expect(server.people).toHaveLength(1);
    expect(server.people[0]?.workouts.size).toBe(2);
  });

  it('takes it along even when the guest’s cookie is gone', async () => {
    asha();
    await add('Mine');
    await sync();
    server.signedIn = null;
    expect(await signIn('asha', 'right')).toEqual({ ok: true });
    expect(await names()).toEqual(['Hers', 'Mine']);
  });

  it('never takes somebody without a username for somebody else without one', async () => {
    const [first, second] = [server.add('one'), server.add('two')]; // both with Google only
    await signIn('one', 'right');
    first.me.username = null;
    await putSetting('me', { ...first.me });
    server.signedIn = null;
    await add('Of the first');
    await sync();
    server.instead = (question) => {
      if (question !== 'POST /auth/google') return null;
      server.signedIn = second;
      return Response.json({ ...second.me, username: null });
    };
    expect(await withGoogle()).toMatchObject({ code: 'others_waiting' });
    expect(second.workouts.size).toBe(0);
  });

  it('changes nothing with a wrong password or without internet', async () => {
    asha();
    await add('Mine');
    expect(await signIn('asha', 'wrong')).toMatchObject({ ok: false, code: 'wrong_sign_in' });
    server.offline = true;
    await add('Second');
    expect(await signIn('asha', 'right')).toMatchObject({ ok: false, code: 'no_internet' });
    expect(await names()).toEqual(['Mine', 'Second']);
    expect(await me()).toMatchObject(nobody);
  });

  it('finds everything after the answer to an earlier try was lost', async () => {
    asha();
    await add('Mine');
    server.loseAnswerTo = 'POST /auth/sign-in';
    expect(await signIn('asha', 'right')).toMatchObject({ code: 'no_internet' });
    server.signedIn = null; // the cookie was lost with the answer
    await add('Second');
    await sync(); // the server says this guest is an account now
    expect(await getSetting('signed_out')).toBe(true);
    expect(await signIn('asha', 'right')).toEqual({ ok: true });
    expect(await names()).toEqual(['Hers', 'Mine', 'Second']);
    expect(server.people[0]?.workouts.size).toBe(3);
  });
});

describe('the language of who signs in', () => {
  it('is the one that they have just chosen here, and the account learns it', async () => {
    asha(); // her account speaks English
    await saveMe({ language: 'ml' });
    const seen: (string | undefined)[] = [];
    const stop = watchMe((now) => seen.push(now?.language));
    expect(await signIn('asha', 'right')).toEqual({ ok: true });
    await sync();
    expect(await me()).toMatchObject({ username: 'asha', language: 'ml' });
    expect(server.people.find((each) => each.me.username === 'asha')?.me.language).toBe('ml');
    expect(new Set(seen)).toEqual(new Set(['ml'])); // not English for a moment either
    stop();
  });

  it('is that of the account when nobody has chosen one here', async () => {
    asha().me.language = 'id';
    expect(await signIn('asha', 'right')).toEqual({ ok: true });
    expect(await me()).toMatchObject({ username: 'asha', language: 'id' });
  });

  it('is that of the account also after somebody else has signed out in theirs', async () => {
    asha();
    await saveMe({ language: 'ml' });
    await saveProgress('ravi', 'right');
    keep('ml');
    await signOut();
    expect(await me()).toMatchObject({ ...nobody, language: 'ml' });
    expect(await signIn('asha', 'right')).toEqual({ ok: true });
    expect(await me()).toMatchObject({ username: 'asha', language: 'en' });
  });
});

describe('an account that was signed out', () => {
  beforeEach(async () => {
    server.add('ravi');
    asha();
    await signIn('asha', 'right');
    server.signedIn = null;
    await add('Waiting');
    await sync();
    expect(await getSetting('signed_out')).toBe(true);
  });

  it('sends what waited when the same person signs in', async () => {
    expect(await signIn('asha', 'right')).toEqual({ ok: true });
    expect(await names()).toEqual(['Hers', 'Waiting']);
    expect(await getSetting('signed_out')).toBeUndefined();
    expect(await db.outbox.count()).toBe(0);
  });

  it('never gives it to another person: the user decides first', async () => {
    expect(await signIn('ravi', 'right')).toMatchObject({ code: 'others_waiting' });
    expect(server.signedIn).toBeNull();
    expect(await names()).toEqual(['Hers', 'Waiting']);
    expect(await signIn('ravi', 'right', { drop: true })).toEqual({ ok: true });
    expect(await names()).toEqual([]);
    expect(await me()).toMatchObject({ username: 'ravi' });
    expect(server.people.find((each) => each.me.username === 'ravi')?.workouts.size).toBe(0);
  });
});

describe('signing out', () => {
  beforeEach(async () => {
    await add('Mine');
    await saveProgress('ravi', 'right');
    await saveSettings({ break_seconds: 60 });
  });

  it('sends what waits, then empties the phone', async () => {
    const guest = await getSetting('guest');
    await add('Second');
    expect(await signOut()).toEqual({ ok: true });
    expect(server.people[0]?.workouts.size).toBe(2);
    expect(await names()).toEqual([]);
    expect(await me()).toMatchObject(nobody);
    expect((await getSetting('guest'))?.id).not.toBe(guest?.id);
    expect(await getSetting('break_seconds')).toBe(60); // belongs to the phone
  });

  it('leaves the language as it is, whatever the phone itself speaks', async () => {
    keep('ml'); // it is on the screens
    expect(await signOut()).toEqual({ ok: true });
    expect(await me()).toMatchObject({ ...nobody, language: 'ml' });
  });

  it('keeps the reps of a session that was left open', async () => {
    const [entry] = await readList();
    const at = '2026-12-26T07:30:00Z';
    await saveRun({
      phone_id: await readPhoneId(),
      ...{ session_id: newId(), started_at: at, last_active_at: at, utc_offset_minutes: 330 },
      items: [
        {
          ...STARTING_NUMBERS,
          workout_id: entry?.workout.id ?? '',
          name: 'Mine',
          description: '',
          body_part: null,
        },
      ],
      ...{ nth: 3, break_seconds: 30, index: 9, done: [7] },
    });
    expect(await signOut()).toEqual({ ok: true });
    expect([...(server.people[0]?.sessions.values() ?? [])]).toMatchObject([
      { done: 7, target: 10 },
    ]);
  });

  it('needs the internet', async () => {
    server.offline = true;
    expect(await signOut()).toMatchObject({ code: 'no_internet' });
    expect(await names()).toEqual(['Mine']);
  });
});

describe('deleting everything', () => {
  it('forgets a guest on the server and on the phone', async () => {
    await add('Mine');
    await sync();
    server.signedIn = null;
    expect(await deleteAccount()).toEqual({ ok: true });
    expect(server.people).toEqual([]);
    expect(await names()).toEqual([]);
    await sync();
    expect(server.people).toEqual([]);
  });

  it('changes nothing without internet', async () => {
    await add('Mine');
    server.offline = true;
    expect(await deleteAccount()).toMatchObject({ code: 'no_internet' });
    expect(await names()).toEqual(['Mine']);
  });
});

describe('asking Jessie', () => {
  const question = { language: 'en', words: 'hello', before: [], plan: [], counted: null };
  const answer = { alarm: 'none', topic: 'none', part: 'none', exercises: [], say: 'Hi!' };

  it('works for somebody the server has never met, and leaves nobody there', async () => {
    server.answers.jessie = answer;
    expect(await askJessie(question)).toEqual({ ok: true, data: answer });
    expect(server.people).toEqual([]);
  });

  it('says why there is none', async () => {
    expect(await askJessie(question)).toMatchObject({ ok: false, code: 'resting' });
    server.offline = true;
    expect(await askJessie(question)).toMatchObject({ ok: false, code: 'no_internet' });
  });

  it('goes on when the server has let go of somebody, without asking for a password', async () => {
    server.answers.jessie = answer;
    await saveProgress('ravi', 'right');
    server.signedIn = null;
    expect(await askJessie(question)).toEqual({ ok: true, data: answer });
    expect(await getSetting('signed_out')).toBeUndefined();
  });
});

describe('the demo', () => {
  it('starts only on an empty phone, and leaves nothing behind', async () => {
    expect(await startDemo()).toEqual({ ok: true });
    expect(await me()).toMatchObject({ is_demo: true });
    expect(await leaveDemo()).toEqual({ ok: true });
    expect(await me()).toMatchObject(nobody);
    await add('Mine');
    expect(await startDemo()).toMatchObject({ code: 'not_sent' });
    expect(await names()).toEqual(['Mine']);
  });

  it('speaks the language of the visitor', async () => {
    await saveMe({ language: 'ml' });
    await sync();
    expect(await startDemo()).toEqual({ ok: true });
    expect(await me()).toMatchObject({ is_demo: true, language: 'ml' });
    expect(server.signedIn?.me.language).toBe('ml');
  });

  it('ends by itself when the server has cleaned it up', async () => {
    await startDemo();
    await add('In the demo');
    server.signedIn = null;
    await sync();
    expect(await me()).toMatchObject(nobody);
    expect(await names()).toEqual([]);
  });
});
