import { newId, newSecret } from '../id';
import { phoneLanguage } from '../text/texts';
import { LIMITS, tidy } from './limits';
import { queue } from './outbox';
import { db, getSetting, putSetting, write } from './schema';
import { finishDeletes } from './workouts';

/** Runs when the app opens. Makes a guest of somebody new, without asking anything. */
export async function openPhone(): Promise<void> {
  await finishDeletes();
  await write(async () => {
    if (await getSetting('me')) return;
    await putSetting('guest', { id: newId(), secret: newSecret() });
    await putSetting('me', {
      id: 0, // the server gives the real one
      username: null,
      name: '',
      is_guest: true,
      is_demo: false,
      has_google: false,
      language: phoneLanguage(),
      daily_goal: 1,
    });
  });
}

export async function saveMe(choice: {
  name?: string;
  language?: 'en' | 'ml';
  daily_goal?: 1 | 2 | 3;
}): Promise<void> {
  const change = { ...choice };
  if (change.name !== undefined) change.name = tidy(change.name, LIMITS.person);
  await write(async () => {
    const me = await getSetting('me');
    if (!me) return;
    await putSetting('me', { ...me, ...change });
    await queue({ kind: 'me', body: change });
  });
}

/** The voice, its speed and the rests belong to this phone, so the server never hears of them. */
export async function saveSettings(change: {
  voice?: string | null;
  speed?: number;
  break_seconds?: number;
}): Promise<void> {
  await write(async () => {
    if (change.voice !== undefined) await putSetting('voice', change.voice);
    if (change.speed !== undefined) await putSetting('speed', change.speed);
    if (change.break_seconds !== undefined) {
      await putSetting('break_seconds', change.break_seconds);
    }
  });
}

/** The user has read the message about a refused change (useSending) and puts it away. */
export async function dismissProblem(id: number): Promise<void> {
  await db.problems.update(id, { read: true });
}
