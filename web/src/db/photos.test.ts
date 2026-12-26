import { expect, it, vi } from 'vitest';
import { newId } from '../id';
import { STARTING_NUMBERS } from '../library';
import { readList } from './read';
import { db } from './schema';
import { saveWorkout } from './workouts';

it('reads all new pictures in one question, so that a long list opens fast', async () => {
  const picture = new Blob(['picture'], { type: 'image/webp' });
  for (let count = 0; count < 20; count++) {
    const draft = { id: newId(), name: 'Curl', description: '', ...STARTING_NUMBERS };
    await saveWorkout(draft, picture);
  }
  const single = vi.spyOn(db.photos, 'get');
  const list = await readList();
  expect(list.filter((entry) => entry.photo)).toHaveLength(20);
  expect(single.mock.calls.length).toBeLessThan(2);
});
