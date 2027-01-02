/** One person with two devices: whatever they do on one of them stays, also when the other one is late. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { ListRow } from '../api/types';
import {
  addReady,
  deleteWorkout,
  moveWorkout,
  openPhone,
  READY,
  readList,
  STARTING_NUMBERS,
  saveWorkout,
  signIn,
} from '.';
import { FakeServer, problem } from './fake-server';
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
const row = (workout_id: string, reps = 10): ListRow => ({ ...STARTING_NUMBERS, workout_id, reps });
const broken = () => problem(500, 'server_error');
const refused = () => problem(422, 'invalid');

let server: FakeServer;
let asha: ReturnType<FakeServer['add']>;
beforeEach(async () => {
  server = new FakeServer();
  asha = server.add('asha');
  await openPhone();
});

const online = () => asha.list.map(({ workout_id, reps }) => [workout_id, reps]);
const here = async () => (await readList()).map(({ workout, reps }) => [workout.id, reps] as const);
/** Somebody taps on "more" or "less" on this phone. */
const change = (id: string, reps: number) => addReady([id], new Map([[id, row(id, reps)]]));
/** Takes an exercise out, and the six seconds for Undo are over. */
async function takeOut(id: string) {
  await deleteWorkout(id);
  await finishDeletes();
}

const mine = { id: 'mine', name: 'Curl', description: '', ...STARTING_NUMBERS };

describe('an own exercise of somebody with a phone and a laptop', () => {
  beforeEach(async () => {
    await signIn('asha', 'right');
    await saveWorkout(mine);
    await sync();
  });

  it('keeps what was typed on the laptop when a number is changed on the phone', async () => {
    const there = asha.workouts.get('mine');
    asha.workouts.set('mine', { ...there, description: 'With the green band' } as never);
    await saveWorkout({ ...mine, reps: 12 }); // as the form does it with one tap on "more"
    await sync();
    expect(asha.workouts.get('mine')?.description).toBe('With the green band');
    expect(asha.list).toMatchObject([{ reps: 12 }]);
  });

  it('keeps the numbers of the laptop when its name is corrected on the phone', async () => {
    asha.list = [row('mine', 15)];
    await saveWorkout({ ...mine, name: 'Wrist curl' });
    await sync();
    expect(asha.workouts.get('mine')?.name).toBe('Wrist curl');
    expect(asha.list).toMatchObject([{ reps: 15 }]);
  });

  it('is sent again, with all of it, when the server had refused it', async () => {
    server.instead = (question) => (question === 'PUT /workouts/second' ? refused() : null);
    const second = { ...mine, id: 'second', name: 'Second', reps: 7 };
    await saveWorkout(second);
    await sync();
    expect(await db.problems.count()).toBe(1);
    server.instead = null;
    await saveWorkout(second); // "Save" once more, without changing anything
    await sync();
    expect(asha.workouts.get('second')?.name).toBe('Second');
    expect(asha.list).toMatchObject([{ reps: 10 }, { workout_id: 'second', reps: 7 }]);
  });
});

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

  it('keeps the order of the laptop, and what was taken out there, when a number is changed here', async () => {
    asha.list = [row(ear), row(neck), row(squeeze)]; // without the first one, because it hurts
    await change(neck, 6);
    await addReady([slide]);
    await sync();
    const all = [
      [ear, 10],
      [neck, 6],
      [squeeze, 10],
      [slide, READY[4]?.suggested?.reps],
    ];
    expect(online()).toEqual(all);
    expect(await here()).toEqual(all);
  });

  it('shows the order of the laptop at once, also when all numbers are the same', async () => {
    asha.list = [row(neck), row(chin)];
    await change(ear, 10);
    await sync();
    expect((await here()).map(([id]) => id)).toEqual([neck, chin, ear]);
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
    expect(online().map(([id]) => id)).toEqual([neck, ear, slide]);
    expect((await here()).map(([id]) => id)).toEqual([neck, ear, slide]);
  });

  it('has everything that was done one after the other while there was no internet', async () => {
    await addReady([slide]);
    await sync();
    server.offline = true;
    await addReady([ear, squeeze]);
    await moveWorkout(neck, -1);
    await change(neck, 6);
    await takeOut(slide);
    await change(squeeze, 4);
    await sync();
    server.offline = false;
    await sync();
    expect(online()).toEqual([
      [neck, 6],
      [chin, 10],
      [ear, READY[2]?.suggested?.reps],
      [squeeze, 4],
    ]);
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

  it.each(['alone', 'with a change after it'])(
    'takes a list that an older version of the app has left in line as it always did: %s',
    async (how) => {
      const old = { kind: 'list' as const, body: [row(neck, 3)] };
      await db.outbox.add({ address: 'list', sending: 0, tries: 0, change: old } as never);
      await db.list.delete(chin);
      await db.list.update(neck, { reps: 3 });
      const isAlone = how === 'alone';
      if (!isAlone) await change(ear, 8);
      await sync();
      expect(online()).toEqual(
        isAlone
          ? [[neck, 3]]
          : [
              [neck, 3],
              [ear, 8],
            ],
      );
    },
  );

  /** The first time the server answers so, and meanwhile somebody does something. */
  function first(answer: () => Response, meanwhile = async () => {}) {
    let isFirst = true;
    server.instead = (question) => {
      if (question !== 'PATCH /list' || !isFirst) return null;
      isFirst = false;
      return answer();
    };
    server.meanwhile = async (question) => {
      if (question !== 'PATCH /list') return;
      server.meanwhile = null;
      await meanwhile();
    };
  }

  it.each([
    ['did not arrive', 'while it was sent', broken],
    ['was refused', 'while it was sent', refused],
    ['was refused', 'later', refused],
  ])('has everything when a list %s, and somebody went on %s', async (_, when, answer) => {
    const more = () => change(neck, 6);
    first(answer, when === 'later' ? undefined : more);
    await change(chin, 12);
    await sync();
    if (when === 'later') await more();
    await sync();
    expect(online()).toEqual([
      [chin, 12],
      [neck, 6],
    ]);
    expect(await db.problems.count()).toBe(0);
  });

  it('has new ones at the end, in the order in which they were made', async () => {
    await change(ear, 8);
    await saveWorkout({ ...mine, reps: 7 }); // goes to the server before the list
    await change(slide, 9);
    await sync();
    expect(online()).toEqual([
      [chin, 10],
      [neck, 10],
      [ear, 8],
      ['mine', 7],
      [slide, 9],
    ]);
  });

  it('has an exercise of their own with its numbers, also when it was made while the list was sent', async () => {
    first(broken, () => saveWorkout({ ...mine, reps: 7 }));
    await change(chin, 12);
    await sync();
    await sync();
    expect(online()).toEqual([
      [chin, 12],
      [neck, 10],
      ['mine', 7],
    ]);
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
