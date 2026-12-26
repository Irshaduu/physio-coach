/** Everything that needs the server. Sending what waits in the outbox comes here too. */
import { notBuilt } from '../not-built';
import type { Outcome } from './types';

/** `drop`: throw away changes that another account left on this phone. Ask the user first. */
type SignInOptions = { drop?: boolean };

/** Signs in with Google, or links Google to whoever is signed in. */
export async function withGoogle(_credential: string, _options?: SignInOptions): Promise<Outcome> {
  return notBuilt('withGoogle');
}

/** Turns the guest into a real account. Everything stays. */
export async function saveProgress(_username: string, _password: string): Promise<Outcome> {
  return notBuilt('saveProgress');
}

export async function signIn(
  _username: string,
  _password: string,
  _options?: SignInOptions,
): Promise<Outcome> {
  return notBuilt('signIn');
}

/** Needs the internet: otherwise the next person would see this person's data. */
export async function signOut(): Promise<Outcome> {
  return notBuilt('signOut');
}

/** Deletes the account, or the guest, and everything on the phone. */
export async function deleteAccount(): Promise<Outcome> {
  return notBuilt('deleteAccount');
}

export async function startDemo(): Promise<Outcome> {
  return notBuilt('startDemo');
}

export async function leaveDemo(): Promise<Outcome> {
  return notBuilt('leaveDemo');
}
