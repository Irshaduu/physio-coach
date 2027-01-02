/** One person with two devices: whatever they do on one of them stays, also when the other one is late. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ListRow } from '../api/types';
import {
  addReady,
  deleteWorkout,
  goOnAsGuest,
  moveWorkout,
  openPhone,
  READY,
  readList,
  STARTING_NUMBERS,
  saveWorkout,
  signIn,
} from '.';
import { FakeServer } from './fake-server';
import { db, putSetting } from './schema';
import { sync } from './sync';
import { finishDeletes } from './workouts';

const [chin, neck, ear, squeeze, slide] = READY.map(({ id }) => id) as [
  string,
  string,
  string,
  string,
  string,
];
const row = (workout_id: string, reps = 10): ListRow => ({
  ...{ workout_id, reps, hold_seconds: 5 },
  ...{ rest_seconds: 3, both_sides: false },
});
const OK = { ok: true };
const broken = () => Response.json({ code: 'server_error', detail: '' }, { status: 500 });

let server: FakeServer;
let asha: ReturnType<FakeServer['add']>;
beforeEach(async () => {
  server = new FakeServer();
  asha = server.add('asha');
  await openPhone();
});

const short = (list: ListRow[]) => list.map(({ workout_id, reps }) => [workout_id, reps]);
const online = () => short(asha.list);
const here = async () => (await readList()).map(({ workout, reps }) => [workout.id, reps] as const);
/** Somebody taps on "more" or "less" on this phone. */
const change = (id: string, reps: number) => addReady([id], new Map([[id, row(id, reps)]]));
/** Takes an exercise out, and the six seconds for Undo are over. */
async function takeOut(id: string) {
  await deleteWorkout(id);
  await finishDeletes();
}

describe('the plan of somebody with a phone and a laptop', () => {
  beforeEach(async () => {
    asha.list = [row(chin), row(neck)];
    await signIn('asha', 'right');
    await sync();
    expect(await here()).toEqual([
      [chin, 10],
      [neck, 10],
    ]);
  });

  it('keeps what the laptop has added when a number is changed on the phone', async () => {
    asha.list.push(row(ear, 7), row(squeeze, 8)); // on the laptop
    await change(chin, 12);
    await sync();
    const all = [
      [chin, 12],
      [neck, 10],
      [ear, 7],
      [squeeze, 8],
    ];
    expect(online()).toEqual(all);
    expect(await here()).toEqual(all); // and the phone shows it at once
  });

  it('keeps the numbers of the laptop when something else is changed on the phone', async () => {
    asha.list = [row(chin, 15), row(neck)];
    await change(neck, 6);
    await addReady([chin, ear]); // the first one is there already, so nothing about it is new
    await moveWorkout(ear, -1);
    await sync();
    const all = [
      [chin, 15],
      [ear, READY[2]?.suggested?.reps],
      [neck, 6],
    ];
    expect(online()).toEqual(all);
    expect(await here()).toEqual(all);
  });

  it('is without what was taken out on the phone, also when that had to wait', async () => {
    asha.list.push(row(ear, 7));
    server.offline = true;
    await takeOut(chin);
    await addReady([slide]);
    await sync();
    server.offline = false;
    await sync();
    expect(online().map(([id]) => id)).toEqual([neck, slide, ear]);
    expect((await here()).map(([id]) => id)).toEqual([neck, slide, ear]);
  });

  it('has what was taken out and put back again', async () => {
    server.offline = true;
    await takeOut(chin);
    await change(chin, 4);
    server.offline = false;
    await sync();
    expect(online()).toEqual([
      [neck, 10],
      [chin, 4],
    ]);
  });

  it.each(['arrived', 'did not arrive'])(
    'is right when the answer was lost and somebody changed their mind: what was sent %s',
    async (what) => {
      await change(chin, 12);
      await addReady([ear]);
      if (what === 'arrived') server.loseAnswerTo = 'PATCH /list';
      else server.instead = (question) => (question === 'PATCH /list' ? broken() : null);
      server.meanwhile = async (question) => {
        if (question !== 'PATCH /list') return;
        server.meanwhile = null;
        await change(chin, 10); // as it was before
        await takeOut(ear);
      };
      await sync();
      server.instead = null;
      await sync();
      expect(online()).toEqual([
        [chin, 10],
        [neck, 10],
      ]);
      expect(await here()).toEqual([
        [chin, 10],
        [neck, 10],
      ]);
    },
  );

  it('takes a list that an older version of the app has left in line as it always did', async () => {
    const change = { kind: 'list' as const, body: [row(neck, 3)] };
    await db.outbox.add({ address: 'list', sending: 0, tries: 0, change } as never);
    await sync();
    expect(online()).toEqual([[neck, 3]]);
  });

  it('is asked for again when the app comes to the front, but not every time', async () => {
    asha.list.push(row(ear));
    server.asked = [];
    await sync();
    expect(server.asked).toEqual([]); // a moment ago
    await putSetting('bootstrap_at', new Date(Date.now() - 61_000).toISOString());
    await sync();
    expect((await here()).map(([id]) => id)).toEqual([chin, neck, ear]);
  });
});

it('what a guest has taken out stays out when the server has to get everything again', async () => {
  await addReady([chin, neck]);
  await sync();
  await takeOut(chin);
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
  expect((await here()).map(([id]) => id)).toEqual([neck]);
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
      expect(await signIn('asha', 'right')).toEqual(OK);
      await addReady([slide]); // the phone looks empty, so somebody begins anew
      server.instead = null;
      await sync();
      const all = [chin, neck, ...(before === 'nobody' ? [] : [ear]), slide];
      expect(online().map(([id]) => id)).toEqual(expect.arrayContaining(all));
      expect((await here()).map(([id]) => id).sort()).toEqual(all.sort());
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
      expect((await here()).map(([id]) => id).sort()).toEqual([chin, neck, slide].sort());
      expect(
        online()
          .map(([id]) => id)
          .sort(),
      ).toEqual([chin, neck, slide].sort());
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
  const mine = { id: 'mine', name: 'Curl', description: '', ...STARTING_NUMBERS };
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
