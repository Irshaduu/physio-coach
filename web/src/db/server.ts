/** Everything a person does that needs the server. Nothing here throws: see Outcome. */
import type { Answer as HerAnswer, Me, Question } from '../api/types';
import { endedSession } from '../coach/ended';
import { firstLanguage } from '../text/texts';
import { locked } from './lock';
import { openPhone, saveMe } from './me';
import { type Answer, ask, isSignedOut, type Refusal } from './request';
import { db, getSetting, putSetting, write } from './schema';
import type { Sent } from './send';
import { endRun, loadRun } from './sessions';
import { becomeMe, clearPhone } from './store';
import { askForGuest, introduce, meet, sync } from './sync';
import type { Outcome } from './types';
import { finishDeletes } from './workouts';

/** `drop`: throw away changes that still wait on this phone. Ask the user first. */
type SignInOptions = { drop?: boolean };

const DONE: Outcome = { ok: true };

/** Whether our server answers. It also wakes it. */
export async function isServerThere(): Promise<boolean> {
  return (await ask('GET', '/health')).ok;
}

/**
 * Signs in whoever has just chosen an account at Google, or links Google to whoever is signed in. The
 * server knows who that is from a cookie, see server/accounts/google.py.
 */
export async function withGoogle(options?: SignInOptions): Promise<Outcome> {
  const language = (await getSetting('me'))?.language ?? firstLanguage();
  return enter('/auth/google', { language }, options);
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

/**
 * Needs the internet: otherwise the next person would see this person's data. `not_sent`: something
 * still waits here. Ask the user, then call it with `drop`.
 */
export async function signOut({ drop = false }: SignInOptions = {}): Promise<Outcome> {
  return locked(async () => {
    await finishDeletes();
    if (!drop) {
      // A session that waits for Continue ends with it. So first all that may still hold it up.
      const waits = await loadRun();
      if (waits || (await isUnsaved())) {
        const before = await sendFirst(waits ? await meet({ now: true }) : undefined);
        if (before) return before;
      }
      if (await isUnsaved()) return { ok: false, code: 'not_sent' };
      if (waits) {
        await endLeftOpen();
        const before = await sendFirst();
        if (before) return before;
      }
    }
    return leave(await ask('POST', '/auth/sign-out'), { drop });
  });
}

/** Deletes the account, or the guest, and everything on the phone. */
export async function deleteAccount(): Promise<Outcome> {
  return locked(async () => {
    const asked = await getSetting('deleting');
    await putSetting('deleting', true);
    const answer = await askAsGuest('DELETE', '/me');
    // Asked before, and now the server knows nobody: the first time has worked.
    if (!answer.ok && answer.status === 401 && asked) return leave(answer, { drop: true });
    if (answer.ok || answer.status > 0) await db.settings.delete('deleting');
    return answer.ok ? leave(answer, { drop: true }) : refused(answer);
  });
}

/** Only on a phone without anybody's data; the Demo screen checks that and says so. */
export async function startDemo(): Promise<Outcome> {
  return locked(async () => {
    const me = await getSetting('me');
    if (me?.is_demo) return DONE;
    if ((await db.workouts.count()) || (await db.sessions.count()) || (await db.outbox.count())) {
      return { ok: false, code: 'not_sent' };
    }
    const utc_offset_minutes = -new Date().getTimezoneOffset();
    const answer = await askToBecome('/demo', { utc_offset_minutes });
    if (!answer.ok) return refused(answer);
    const language = me?.language ?? answer.data.language;
    if (!(await replaceMe({ ...answer.data, language }))) {
      await ask('POST', '/auth/sign-out'); // something was saved meanwhile, and stays
      return { ok: false, code: 'not_sent' };
    }
    await saveMe({ language }); // the visitor's, not the demo's
    return arrived(await meet({ now: true }));
  });
}

/** What the AI says as Jessie. Who only asks needs no account, so the server makes no guest for it. */
export async function askJessie(question: Question): Promise<Answer<HerAnswer>> {
  return ask('POST', '/jessie', question);
}

export async function leaveDemo(): Promise<Outcome> {
  return locked(async () => leave(await ask('POST', '/auth/sign-out'), { drop: true }));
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
    const answer = await askToBecome(path, body);
    if (!answer.ok) return refused(answer);

    if (await isSamePerson(me, answer.data)) await becomeMe(answer.data);
    else if (!(await replaceMe(answer.data, { drop: drop || me?.is_demo }))) {
      await ask('POST', '/auth/sign-out?again=true'); // nobody is signed in until the user has decided
      return { ok: false, code: 'others_waiting' };
    }
    await meet({ now: true });
    sync().catch(() => {}); // fetches the pictures, and goes on trying if something is missing
    return DONE;
  });
}

/**
 * Asks to be somebody else from now on. If the answer is lost, the cookie may be theirs already, so
 * the next conversation starts with "who am I?" before anything is sent.
 */
async function askToBecome(path: string, body?: object): Promise<Answer<Me>> {
  const before = await getSetting('bootstrap_at');
  await db.settings.delete('bootstrap_at');
  const answer = await ask<Me>('POST', path, body);
  const no = !answer.ok && answer.status > 0 && answer.status < 500;
  if (no && before) await putSetting('bootstrap_at', before);
  return answer;
}

/** Does what is on this phone belong to the person who has just signed in? */
async function isSamePerson(before: Me | undefined, now: Me): Promise<boolean> {
  if (!before?.is_guest) return before?.id === now.id;
  if (!(await getSetting('signed_out'))) return true; // the server has moved it along
  return (await askForGuest()).ok; // this guest became an account earlier. This one?
}

/** Empties the phone for somebody else. False: something still waits here, so nothing was done. */
function replaceMe(me: Me, { drop = false } = {}): Promise<boolean> {
  return write(async () => {
    if (!drop && (await isUnsaved())) return false;
    await clearPhone();
    await becomeMe(me);
    return true;
  });
}

/** A session that was left open counts, although nobody will go on with it. */
async function endLeftOpen(): Promise<void> {
  const run = await loadRun();
  if (!run) return;
  const session = endedSession(run, 'stopped', (await getSetting('me'))?.daily_goal ?? 1);
  await endRun(run, session);
}

/** Something exists only on this phone: it waits, or the server refused it. */
async function isUnsaved(): Promise<boolean> {
  return (await db.outbox.count()) + (await db.problems.count()) > 0;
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
async function leave(
  answer: { ok: true } | Refusal,
  { drop }: { drop: boolean },
): Promise<Outcome> {
  if (!answer.ok && answer.status !== 401) return refused(answer);
  return write(async (): Promise<Outcome> => {
    if (!drop && (await db.outbox.count())) {
      await putSetting('signed_out', true); // saved a moment ago, so it stays until they decide
      return { ok: false, code: 'not_sent' };
    }
    await clearPhone();
    await openPhone();
    return DONE;
  });
}

function arrived(sent: string): Outcome {
  if (sent === 'sent') return DONE;
  return { ok: false, code: sent === 'no_internet' ? 'no_internet' : 'server_error' };
}

function refused({ code, field }: Refusal): Outcome {
  return { ok: false, code, field };
}
