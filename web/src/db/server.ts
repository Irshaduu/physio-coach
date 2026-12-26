/** Everything a person does that needs the server. Nothing here throws: see Outcome. */
import type { Me } from '../api/types';
import { getMissing } from './downloads';
import { locked } from './lock';
import { openPhone } from './me';
import { type Answer, ask, isSignedOut, type Refusal } from './request';
import { db, getSetting } from './schema';
import type { Sent } from './send';
import { becomeMe, clearPhone } from './store';
import { introduce, meet } from './sync';
import type { Outcome } from './types';
import { finishDeletes } from './workouts';

/** `drop`: throw away changes that another account left on this phone. Ask the user first. */
type SignInOptions = { drop?: boolean };

const DONE: Outcome = { ok: true };

/** Signs in with Google, or links Google to whoever is signed in. */
export async function withGoogle(credential: string, options?: SignInOptions): Promise<Outcome> {
  return enter('/auth/google', { credential }, options);
}

export async function signIn(
  username: string,
  password: string,
  options?: SignInOptions,
): Promise<Outcome> {
  return enter('/auth/sign-in', { username, password }, options);
}

/** Turns the guest into a real account. Everything stays. */
export async function saveProgress(username: string, password: string): Promise<Outcome> {
  return locked(async () => {
    const before = await sendFirst();
    if (before) return before;
    const answer = await askAsGuest<Me>('POST', '/auth/save', { username, password });
    if (!answer.ok) return refused(answer);
    await becomeMe(answer.data);
    return DONE;
  });
}

/** Needs the internet: otherwise the next person would see this person's data. */
export async function signOut(): Promise<Outcome> {
  return locked(async () => {
    await finishDeletes();
    if (await db.outbox.count()) {
      const before = await sendFirst();
      if (before) return before;
    }
    return leave(await ask('POST', '/auth/sign-out'));
  });
}

/** Deletes the account, or the guest, and everything on the phone. */
export async function deleteAccount(): Promise<Outcome> {
  return locked(async () => {
    const answer = await askAsGuest('DELETE', '/me');
    return answer.ok ? leave(answer) : refused(answer);
  });
}

/** Only on a phone without anybody's data; the Demo screen checks that and says so. */
export async function startDemo(): Promise<Outcome> {
  return locked(async () => {
    if ((await getSetting('me'))?.is_demo) return DONE;
    if ((await db.workouts.count()) || (await db.sessions.count()) || (await db.outbox.count())) {
      return { ok: false, code: 'not_sent' };
    }
    const answer = await ask<Me>('POST', '/demo');
    if (!answer.ok) return refused(answer);
    await clearPhone();
    await becomeMe(answer.data);
    return arrived(await meet({ now: true }));
  });
}

export async function leaveDemo(): Promise<Outcome> {
  return locked(async () => leave(await ask('POST', '/auth/sign-out')));
}

/** Signing in, by password or with Google. */
async function enter(path: string, body: object, { drop = false }: SignInOptions = {}) {
  return locked(async (): Promise<Outcome> => {
    const me = await getSetting('me');
    if (!(await getSetting('signed_out')) && !me?.is_demo) {
      // What a guest made moves along on the server, but only if it knows that this is the guest.
      const guest = me?.is_guest && ((await db.workouts.count()) || (await db.sessions.count()));
      const before = await sendFirst(guest ? await introduce() : 'sent');
      // A guest who is an account by now cannot send as a guest any more, only after signing in.
      if (before && !(await getSetting('signed_out'))) return before;
    }
    const answer = await ask<Me>('POST', path, body);
    if (!answer.ok) return refused(answer);

    const samePerson = me?.is_guest || me?.username === answer.data.username;
    if (!samePerson) {
      if (!me?.is_demo && !drop && (await db.outbox.count())) {
        await ask('POST', '/auth/sign-out'); // nobody is signed in until the user has decided
        return { ok: false, code: 'others_waiting' };
      }
      await clearPhone();
    }
    await becomeMe(answer.data);
    await meet({ now: true }); // if this fails, the sync goes on trying
    getMissing().catch(() => {}); // the next conversation tries again
    return DONE;
  });
}

/** Sends what waits. Null: the server has all of it. */
async function sendFirst(known: Sent = 'sent'): Promise<Outcome | null> {
  await finishDeletes();
  const sent = known === 'sent' ? await meet() : known;
  if (sent === 'sent') return null;
  return { ok: false, code: sent === 'no_internet' ? 'no_internet' : 'not_sent' };
}

/** For a guest the server does not know yet, or not any more. */
async function askAsGuest<T>(method: string, path: string, body?: object): Promise<Answer<T>> {
  const answer = await ask<T>(method, path, body);
  if (answer.ok || !isSignedOut(answer) || !(await getSetting('me'))?.is_guest) return answer;
  return (await introduce()) === 'sent' ? ask<T>(method, path, body) : answer;
}

/** The server has let go of this person. The phone does the same, and starts as a new guest. */
async function leave(answer: { ok: true } | Refusal): Promise<Outcome> {
  if (!answer.ok && !isSignedOut(answer)) return refused(answer);
  await clearPhone();
  await openPhone();
  return DONE;
}

function arrived(sent: string): Outcome {
  if (sent === 'sent') return DONE;
  return { ok: false, code: sent === 'no_internet' ? 'no_internet' : 'server_error' };
}

function refused({ code, field }: Refusal): Outcome {
  return { ok: false, code, field };
}
