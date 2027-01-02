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

it('shows the plan without a picture that is damaged', async () => {
  const picture = new Blob(['picture'], { type: 'image/webp' });
  for (const id of ['healthy', 'damaged']) {
    await saveWorkout({ id, name: id, description: '', ...STARTING_NUMBERS }, picture);
  }
  const broken = new DOMException('Failed to read large IndexedDB value', 'DataError');
  vi.spyOn(db.photos, 'bulkGet').mockRejectedValue(broken);
  const get = db.photos.get.bind(db.photos);
  vi.spyOn(db.photos, 'get').mockImplementation(((id: string) =>
    id === 'damaged' ? Promise.reject(broken) : get(id)) as never);
  const pictures = (await readList()).map(({ workout, photo }) => [workout.id, photo]);
  expect(pictures).toEqual([
    ['healthy', expect.stringMatching(/^blob:/)],
    ['damaged', null],
  ]);
});
