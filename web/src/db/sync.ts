/** Keeps the phone and the server the same. Runs by itself; no screen ever waits for it. */
import type { Bootstrap, Me } from '../api/types';
import { getMissing } from './downloads';
import { locked } from './lock';
import { openPhone } from './me';
import { addressOf, lineUp, onNewChange } from './outbox';
import { type Answer, ask, isSignedOut } from './request';
import { db, getSetting, putSetting, write } from './schema';
import { type Sent, sendWaiting } from './send';
import { clearPhone, store } from './store';

const RETRY_MS = 30_000;
const MINUTE = 60_000;

let running: Promise<void> | null = null;
let again = false;
let downloading: Promise<void> | null = null;
let downloadAgain = false;
let retry: ReturnType<typeof setTimeout> | undefined;

/** Call once, when the app starts. */
export function startSync(): void {
  if (import.meta.env.MODE === 'review' || import.meta.env.MODE === 'sample') return;
  void sync();
  for (const what of ['online', 'focus']) addEventListener(what, () => void sync());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void sync();
  });
  onNewChange(() => void syncUnlessSignedOut());
}

/** Sends what waits and, at most once a minute, asks for everything: there may be another phone. */
export function sync(): Promise<void> {
  again = true;
  running ??= (async () => {
    try {
      while (again) {
        again = false;
        await locked(() => meet());
      }
    } finally {
      running = null;
      await planRetry();
    }
  })();
  return running.then(download); // pictures and clips never hold up what somebody has saved
}

function download(): Promise<void> {
  downloadAgain = true;
  downloading ??= (async () => {
    try {
      while (downloadAgain) {
        downloadAgain = false;
        await getMissing();
      }
    } finally {
      downloading = null;
    }
  })();
  return downloading;
}

async function syncUnlessSignedOut(): Promise<void> {
  if (!(await getSetting('signed_out'))) await sync();
}

async function planRetry(): Promise<void> {
  clearTimeout(retry);
  const { me, signed_out, bootstrap_at } = await readState();
  if (signed_out || document.visibilityState === 'hidden') return;
  const empty = me && !bootstrap_at; // nobody knows yet what the server has of them
  if (empty || (await db.outbox.count())) retry = setTimeout(() => void sync(), RETRY_MS);
}

/**
 * One whole conversation with the server. Runs only inside `locked`.
 * `now`: also fetch everything when the last time is less than a minute ago.
 */
export async function meet({ now = false } = {}): Promise<Sent> {
  if (await getSetting('guest_asked')) await sendEverythingAgain();
  let unsure = !(await getSetting('bootstrap_at')) || !!(await getSetting('signed_out'));
  let wanted = now;

  for (let round = 0; round < 5; round++) {
    if (!unsure) {
      const sent = await sendWaiting();
      if (sent === 'signed_out' && (await introduce()) === 'sent') continue;
      if (sent !== 'sent') return (await getSetting('signed_out')) ? 'signed_out' : sent;
      if (!wanted && !(await isOld())) return 'sent';
    }
    const everything = await ask<Bootstrap>('GET', '/bootstrap');
    if (everything.ok) {
      const newPhone = unsure && !(await getSetting('bootstrap_at'));
      const end = await store(everything.data);
      if (end === 'other') {
        if (!(await getSetting('me'))?.is_guest) return introduce();
        const left = await ask('POST', '/auth/sign-out'); // a demo that was never opened here
        if (!left.ok) return left.code === 'no_internet' ? 'no_internet' : 'later';
        unsure = true;
        continue;
      }
      if (newPhone && everything.data.me.is_guest) {
        const key = await askForGuest(); // gives the guest this phone's key
        if (!key.ok) await db.settings.delete('bootstrap_at'); // so it is tried again
      }
      if (end === 'stored') return 'sent';
      wanted = true;
    } else if (!isSignedOut(everything)) {
      return everything.code === 'no_internet' ? 'no_internet' : 'later';
    } else if (await isNobodyYet()) {
      await putSetting('bootstrap_at', new Date().toISOString());
      return 'sent'; // the guest is made on the server when there is something to keep
    } else {
      const met = await introduce();
      if (met !== 'sent') return met;
    }
    unsure = false;
  }
  return 'later';
}

/** The server does not know this phone. A guest signs in again by itself, nobody else can. */
export async function introduce(): Promise<Sent> {
  const me = await getSetting('me');
  if (me?.is_demo) {
    await clearPhone(); // demo accounts live for one day
    await openPhone();
    return 'signed_out';
  }
  if (!me?.is_guest) return signOutHere();

  await putSetting('guest_asked', true);
  const answer = await askForGuest();
  if (answer.ok) {
    if (answer.data.created) await sendEverythingAgain();
    await db.settings.delete('guest_asked');
    return 'sent';
  }
  if (answer.status > 0 && answer.status < 500) await db.settings.delete('guest_asked');
  if (answer.code === 'saved') return signOutHere(); // this guest is a real account by now
  return answer.code === 'no_internet' ? 'no_internet' : 'later';
}

export async function askForGuest(): Promise<Answer<{ me: Me; created: boolean }>> {
  const guest = await getSetting('guest');
  const language = (await getSetting('me'))?.language;
  return ask('POST', '/auth/guest', { ...guest, language });
}

/** Everything stays on the phone and waits, until the person has signed in again. */
async function signOutHere(): Promise<'signed_out'> {
  await putSetting('signed_out', true);
  return 'signed_out';
}

/**
 * The server had forgotten this guest, or never knew them. Puts everything on this phone in line
 * again. Sending something twice changes nothing.
 */
async function sendEverythingAgain(): Promise<void> {
  await write(async () => {
    const refused = new Set((await db.problems.toArray()).map((row) => addressOf(row.change)));
    const waiting = (await db.outbox.toArray()).map(({ change }) => change);
    await db.outbox.clear();
    for (const change of waiting) if (change.kind.endsWith('_gone')) await lineUp(change);
    const me = await getSetting('me');
    if (me) {
      const { name, language, daily_goal } = me;
      await lineUp({ kind: 'me', body: { name, language, daily_goal } });
    }
    for (const { id, mine, name, description, body_part } of await db.workouts.toArray()) {
      if (!mine || refused.has(`workout/${id}`)) continue;
      await lineUp({ kind: 'workout', id, body: { name, description, body_part } });
      if (refused.has(`photo/${id}`)) continue;
      if (await db.photos.get(id)) await lineUp({ kind: 'photo', id });
    }
    for (const { id, items, ended_at, done: _, target: __, ...rest } of await db.sessions
      .orderBy('started_at')
      .toArray()) {
      if (!items || !ended_at || refused.has(`session/${id}`)) continue;
      await lineUp({ kind: 'session', id, body: { ...rest, items, ended_at } });
    }
    const rows = await db.list.orderBy('position').toArray();
    const gone = waiting.flatMap((change) =>
      change.kind === 'list' ? (change.done?.gone ?? []) : [],
    );
    if (rows.length || gone.length) {
      const body = rows.map(({ position: _, ...row }) => row);
      const changed = rows.map((row) => row.workout_id);
      await lineUp({ kind: 'list', body, done: { added: [], changed, gone, moved: true } });
    }
    await db.settings.delete('guest_asked');
  });
}

/** Somebody who has only looked around so far. */
async function isNobodyYet(): Promise<boolean> {
  const { me, signed_out } = await readState();
  if (!me?.is_guest || signed_out || (await db.outbox.count())) return false;
  return !(await db.workouts.count()) && !(await db.sessions.count());
}

async function isOld(): Promise<boolean> {
  const last = Date.parse((await getSetting('bootstrap_at')) ?? '');
  return !(Math.abs(Date.now() - last) < MINUTE); // also when the clock was set back
}

async function readState() {
  return {
    me: await getSetting('me'),
    signed_out: await getSetting('signed_out'),
    bootstrap_at: await getSetting('bootstrap_at'),
  };
}
