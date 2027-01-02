/** What did not get through, or is not known on one side, comes together all the same. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ListRow } from '../api/types';
import {
  addReady,
  deleteWorkout,
  goOnAsGuest,
  openPhone,
  READY,
  readList,
  STARTING_NUMBERS,
  saveWorkout,
  signIn,
} from '.';
import { FakeServer, problem } from './fake-server';
import { db } from './schema';
import { sync } from './sync';
import { finishDeletes } from './workouts';

const [chin, neck, ear, slide] = READY.map(({ id }) => id) as [string, string, string, string];
const row = (workout_id: string): ListRow => ({ workout_id, ...STARTING_NUMBERS });
const mine = { id: 'mine', name: 'Curl', description: '', ...STARTING_NUMBERS };
const broken = () => problem(500, 'server_error');

let server: FakeServer;
let asha: ReturnType<FakeServer['add']>;
beforeEach(async () => {
  server = new FakeServer();
  asha = server.add('asha');
  await openPhone();
});

const idsOf = (list: ListRow[]) => list.map(({ workout_id }) => workout_id);
const here = async () => (await readList()).map(({ workout }) => workout.id);

it('what a guest has taken out stays out when the server has to get everything again', async () => {
  await addReady([chin, neck]);
  await sync();
  await deleteWorkout(chin);
  await finishDeletes();
  server.signedIn = null; // the cookie is gone
  let isLost = false;
  server.instead = (question) => {
    if (question !== 'POST /auth/guest' || isLost) return null;
    isLost = true; // so the phone does not know whether the server still has this guest
    return broken();
  };
  await sync();
  expect(isLost).toBe(true);
  await sync();
  expect(server.signedIn).toMatchObject({ list: [{ workout_id: neck }] });
  expect(await here()).toEqual([neck]);
});

it('a guest whom the server has forgotten is there again with everything, and with its numbers', async () => {
  await saveWorkout({ ...mine, reps: 7 });
  await addReady([chin], new Map([[chin, { ...STARTING_NUMBERS, reps: 4 }]]));
  await sync();
  server.people = [];
  server.signedIn = null;
  await saveWorkout({ ...mine, id: 'second', reps: 8 });
  await sync();
  expect(server.people[0]?.list).toMatchObject([
    { workout_id: 'mine', reps: 7 },
    { workout_id: chin, reps: 4 },
    { workout_id: 'second', reps: 8 },
  ]);
});

describe('a plan that the phone has not heard of yet', () => {
  it.each(['nobody', 'a guest with an exercise'])(
    'stays when somebody signs in and its answer gets lost: %s',
    async (before) => {
      asha.list = [row(chin), row(neck)];
      if (before !== 'nobody') await addReady([ear]);
      await sync();
      let isIn = false;
      server.instead = (question) => {
        isIn ||= question === 'POST /auth/sign-in';
        return isIn && question === 'GET /bootstrap' ? broken() : null;
      };
      expect(await signIn('asha', 'right')).toEqual({ ok: true });
      await addReady([slide]); // the phone looks empty, so somebody begins anew
      server.instead = null;
      await sync();
      const all = [chin, neck, ...(before === 'nobody' ? [] : [ear]), slide];
      expect(idsOf(asha.list)).toEqual(expect.arrayContaining(all));
      expect((await here()).sort()).toEqual(all.sort());
    },
  );

  /** Its tables are new, but the cookie of the browser came along. */
  describe('on the home screen of an iPhone', () => {
    beforeEach(() => {
      const guest = server.add(null, 'of-the-browser', 'secret');
      guest.list = [row(chin), row(neck)];
      server.signedIn = guest;
      asha = guest;
    });

    it('stays when somebody is quicker than the server', async () => {
      server.meanwhile = async (question) => {
        if (question !== 'GET /bootstrap') return;
        server.meanwhile = null;
        await goOnAsGuest();
        await addReady([slide]);
      };
      await sync();
      expect((await here()).sort()).toEqual([chin, neck, slide].sort());
      expect(idsOf(asha.list).sort()).toEqual([chin, neck, slide].sort());
    });

    it('is asked for again by itself when the first answer does not come', async () => {
      const timer = vi.spyOn(globalThis, 'setTimeout');
      server.instead = (question) => (question === 'GET /bootstrap' ? broken() : null);
      await sync();
      expect(timer.mock.calls.map(([, ms]) => ms)).toContain(30_000);
    });
  });
});

it('the photo of a new exercise gets online, also when its name is changed while it is sent', async () => {
  await saveWorkout(mine, new Blob(['x'], { type: 'image/webp' }));
  let isFirst = true;
  server.instead = (question) => {
    if (question !== 'PUT /workouts/mine' || !isFirst) return null;
    isFirst = false;
    return broken();
  };
  server.meanwhile = async (question) => {
    if (question !== 'PUT /workouts/mine') return;
    server.meanwhile = null;
    await saveWorkout({ ...mine, name: 'Wrist curl' });
  };
  await sync();
  await sync();
  const online = server.signedIn?.workouts.get('mine');
  expect(online).toMatchObject({ name: 'Wrist curl', photo_url: expect.any(String) });
  expect(await db.problems.count()).toBe(0);
});
