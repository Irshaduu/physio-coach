/** What somebody has tapped on this phone stays when they sign in, whatever the internet does. */
import { beforeEach, describe, expect, it } from 'vitest';
import { newId } from '../id';
import { keep } from '../text/texts';
import {
  openPhone,
  readMe,
  STARTING_NUMBERS,
  saveMe,
  saveProgress,
  saveWorkout,
  signIn,
  signOut,
  startDemo,
  watchMe,
} from '.';
import { FakeServer } from './fake-server';
import { putSetting } from './schema';
import { sync } from './sync';

const OK = { ok: true };
let server: FakeServer;
let asha: ReturnType<FakeServer['add']>;
beforeEach(async () => {
  server = new FakeServer();
  asha = server.add('asha'); // her account speaks English
  await openPhone();
});

/** All languages that the phone had from now on, in their order. */
function watch(): (string | undefined)[] {
  const seen: (string | undefined)[] = [];
  watchMe((me) => me?.language !== seen.at(-1) && seen.push(me?.language));
  return seen;
}

describe('the language of who signs in', () => {
  it('is the one that they have just chosen here, and the account learns it', async () => {
    await saveMe({ language: 'ml' });
    const seen = watch();
    expect(await signIn('asha', 'right')).toEqual(OK);
    await sync();
    expect(await readMe()).toMatchObject({ username: 'asha', language: 'ml' });
    expect(asha.me.language).toBe('ml');
    expect(seen).toEqual(['ml']); // not English for a moment either
  });

  it.each([null, 'ml'] as const)(
    'is also the one that they tap while the server still works on it, after %s',
    async (before) => {
      if (before) await saveMe({ language: before });
      server.meanwhile = async (question) => {
        if (question === 'POST /auth/sign-in') await saveMe({ language: 'id' });
      };
      const seen = watch();
      expect(await signIn('asha', 'right')).toEqual(OK);
      await sync();
      expect(await readMe()).toMatchObject({ username: 'asha', language: 'id' });
      expect(asha.me.language).toBe('id');
      expect(seen).toEqual([before ?? 'en', 'id']);
    },
  );

  it.each(['nothing', 'an exercise'])(
    'stays when the answer of the server was lost, for a guest with %s',
    async (made) => {
      await saveMe({ language: 'ml' });
      const mine = { id: newId(), name: 'Curl', description: '', ...STARTING_NUMBERS };
      if (made === 'an exercise') await saveWorkout(mine);
      await sync();
      server.loseAnswerTo = 'POST /auth/sign-in';
      expect(await signIn('asha', 'right')).toMatchObject({ code: 'no_internet' });
      await sync(); // the phone asks by itself who it is now
      expect(await signIn('asha', 'right')).toEqual(OK);
      await sync();
      expect(await readMe()).toMatchObject({ username: 'asha', language: 'ml' });
      expect(asha.me.language).toBe('ml');
    },
  );

  it('is that of the account when nobody has chosen one here', async () => {
    asha.me.language = 'id';
    expect(await signIn('asha', 'right')).toEqual(OK);
    expect(await readMe()).toMatchObject({ username: 'asha', language: 'id' });
  });

  it('is the newest one of the account when the same person has to sign in here again', async () => {
    expect(await signIn('asha', 'right')).toEqual(OK);
    await saveMe({ language: 'ml' });
    await sync();
    asha.me.language = 'id'; // on the laptop
    server.signedIn = null;
    await putSetting('signed_out', true);
    expect(await signIn('asha', 'right')).toEqual(OK);
    await sync();
    expect(await readMe()).toMatchObject({ username: 'asha', language: 'id' });
    expect(asha.me.language).toBe('id');
  });

  it('is that of the account also after somebody else has signed out in theirs', async () => {
    await saveMe({ language: 'ml' });
    await saveProgress('ravi', 'right');
    keep('ml'); // it is on the screens
    await signOut();
    expect(await readMe()).toMatchObject({ is_guest: true, language: 'ml' });
    expect(await signIn('asha', 'right')).toEqual(OK);
    expect(await readMe()).toMatchObject({ username: 'asha', language: 'en' });
  });
});

it('the demo speaks the language of the visitor, from the first moment', async () => {
  await saveMe({ language: 'ml' });
  await sync();
  const seen = watch();
  expect(await startDemo()).toEqual(OK);
  expect(await readMe()).toMatchObject({ is_demo: true, language: 'ml' });
  expect(server.signedIn?.me.language).toBe('ml');
  expect(seen).toEqual(['ml']);
});
