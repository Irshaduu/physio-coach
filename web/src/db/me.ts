import type { Me } from '../api/types';
import { newId, newSecret } from '../id';
import { firstLanguage } from '../text/texts';
import { LIMITS, tidy } from './limits';
import { queue } from './outbox';
import { db, getSetting, putSetting, write } from './schema';
import { finishDeletes } from './workouts';

/** Runs when the app opens. Makes a guest of somebody new, without asking anything. */
export async function openPhone(): Promise<void> {
  await finishDeletes().catch(() => {}); // not on a full phone: the plan is there all the same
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
      language: firstLanguage(), // also after signing out: no text changes by itself
      daily_goal: 1,
    });
  });
}

/** The first page does not ask again. */
export async function goOnAsGuest(): Promise<void> {
  await write(() => putSetting('entered', true));
}

export async function saveMe(choice: {
  name?: string;
  language?: Me['language'];
  daily_goal?: 1 | 2 | 3;
}): Promise<void> {
  const change = { ...choice };
  if (change.name !== undefined) change.name = tidy(change.name, LIMITS.person);
  await write(async () => {
    const me = await getSetting('me');
    if (!me) return;
    await putSetting('me', { ...me, ...change });
    if (change.language) await putSetting('chose_language', true);
    await queue({ kind: 'me', body: change });
  });
}

/** Whether an AI may answer what this person asks Jessie. Each phone asks that once. */
export async function saveWantsAi(wants: boolean): Promise<void> {
  await write(() => putSetting('wants_ai', wants));
}

/** The rests belong to this phone, so the server never hears of them. */
export async function saveSettings(change: { break_seconds: number }): Promise<void> {
  await write(() => putSetting('break_seconds', change.break_seconds));
}

/** The user has read the message about a refused change (useSending) and puts it away. */
export async function dismissProblem(id: number): Promise<void> {
  await db.problems.update(id, { read: true });
}
