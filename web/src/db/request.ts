/** One question to the server, and an answer that never throws. */
import type { Problem } from '../api/types';

export type Refusal = {
  ok: false;
  status: number; // 0: no answer at all
  code: Problem['code'] | 'no_internet';
  field?: string | null;
};
export type Answer<T> = { ok: true; data: T } | Refusal;

const NO_ANSWER: Refusal = { ok: false, status: 0, code: 'no_internet' };
const WAIT_MS = 30_000;
const WAIT_PHOTO_MS = 90_000;

/** Asks the server. `body` is sent as JSON, a FormData as it is. */
export async function ask<T>(method: string, path: string, body?: unknown): Promise<Answer<T>> {
  try {
    if (method === 'GET') return await read<T>(await call(method, path));
    if (!token()) await call('GET', '/csrf');
    const answer = await read<T>(await call(method, path, body));
    if (answer.ok || answer.code !== 'csrf') return answer;
    await call('GET', '/csrf'); // the cookie was old, or belonged to somebody who signed out
    return await read<T>(await call(method, path, body));
  } catch (error) {
    const tooSlow = body instanceof FormData && (error as Error)?.name === 'TimeoutError';
    // A photo this line cannot carry counts as a try, or it would hold up everything behind it.
    return tooSlow ? { ok: false, status: 504, code: 'server_error' } : NO_ANSWER;
  }
}

type Bytes = { type: string; bytes: ArrayBuffer };

/** A picture or a clip. `none`: the server does not have it. `no_answer`: ask again later. */
export async function askBytes(
  address: string,
  kind: 'image/' | 'audio/',
): Promise<Bytes | 'none' | 'no_answer'> {
  try {
    const response = await fetch(address, { signal: AbortSignal.timeout(WAIT_MS) });
    const type = response.headers.get('Content-Type') ?? '';
    if (response.status === 429) return 'no_answer'; // enough for now
    if (!response.ok || !type.startsWith(kind)) return 'none';
    return { type, bytes: await response.arrayBuffer() };
  } catch {
    return 'no_answer';
  }
}

/** Is this the server's way of saying "I do not know you"? */
export function isSignedOut(refusal: Refusal): boolean {
  return refusal.status === 401 || refusal.status === 403;
}

function call(method: string, path: string, body?: unknown): Promise<Response> {
  const headers: Record<string, string> = {};
  if (method !== 'GET') headers['X-CSRFToken'] = token();
  const isFile = body instanceof FormData;
  if (body !== undefined && !isFile) headers['Content-Type'] = 'application/json';
  return fetch(`/api${path}`, {
    method,
    headers,
    body: isFile ? body : body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(isFile ? WAIT_PHOTO_MS : WAIT_MS),
  });
}

/**
 * Only what our own server says counts. A hotel's sign-in page or the host's error page is the same
 * as no answer: it must never look like "saved" or "refused".
 */
async function read<T>(response: Response): Promise<Answer<T>> {
  if (response.status === 204) return { ok: true, data: undefined as T };
  const isJson = response.headers.get('Content-Type')?.includes('json');
  const data = isJson ? await response.json() : null;
  if (response.ok) return isJson ? { ok: true, data: data as T } : NO_ANSWER;
  const problem = data as Problem | null;
  if (problem?.code) {
    return { ok: false, status: response.status, code: problem.code, field: problem.field };
  }
  if (response.status === 413) return { ok: false, status: 413, code: 'too_large' }; // the host's
  return { ok: false, status: 503, code: 'server_error' };
}

function token(): string {
  return document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)?.[1] ?? '';
}
