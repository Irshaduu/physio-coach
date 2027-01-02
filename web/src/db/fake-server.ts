/** A made-up server for the tests of sending. It keeps the promises of the real one. */
import { vi } from 'vitest';
import type {
  Bootstrap,
  ListChange,
  ListRow,
  Me,
  SessionIn,
  SessionTotal,
  Workout,
} from '../api/types';
import { STARTING_NUMBERS } from '../library';
import { READY } from './library';

type Person = {
  me: Me;
  guest_id: string | null;
  secret: string;
  workouts: Map<string, Workout>;
  list: ListRow[];
  sessions: Map<string, SessionTotal>;
};
type Body = Record<string, unknown>;

let lastId = 0;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
const nothing = () => new Response(null, { status: 204 });
export const problem = (status: number, code: string) => json(status, { code, detail: '' });

/** The same as `save_list` in server/workouts/mine.py. An older app sends the rows alone. */
function listOf({ list, workouts }: Person, body: Body): ListRow[] {
  const rows = (Array.isArray(body) ? body : body.rows) as ListRow[];
  const sent = new Map(rows.map((row) => [row.workout_id, row]));
  const now = new Map(list.map((row) => [row.workout_id, row]));
  const whole = { added: [], changed: [...sent.keys()], gone: [...now.keys()], moved: true };
  const done = Array.isArray(body) ? whole : (body as unknown as ListChange);
  const added = new Set<string>(done.added);
  const isNew = new Set<string>([...done.added, ...done.changed]);
  const gone = new Set<string>(done.gone);

  const isKnown = (id: string) => workouts.has(id) || READY.some((each) => each.id === id);
  const ids = [...sent.keys()].filter(isKnown);
  const here = ids.filter((id) => isNew.has(id) || now.has(id));
  const there = [...now.keys()].filter((id) => !gone.has(id));
  const order = done.moved
    ? here
    : [...there.filter((id) => !added.has(id)), ...ids.filter((id) => added.has(id)), ...here];
  return [...new Set([...order, ...there, ...workouts.keys()])].map(
    (id) =>
      (isNew.has(id) ? sent.get(id) : undefined) ??
      now.get(id) ?? { workout_id: id, ...STARTING_NUMBERS },
  );
}

export class FakeServer {
  people: Person[] = [];
  signedIn: Person | null = null;
  asked: string[] = []; // "PUT /list", in the order they came
  offline = false;
  /** Does the work, but its answer never arrives. Once. */
  loseAnswerTo: string | null = null;
  /** Answers this instead, as long as it is set. */
  instead: ((question: string) => Response | null) | null = null;
  /** What the AI says. Without it there is none. */
  answers: { jessie?: object } = {};
  /** Runs while the server works on something, before it answers. */
  meanwhile: ((question: string) => Promise<void>) | null = null;

  constructor() {
    // biome-ignore lint/suspicious/noDocumentCookie: this is how the browser would get it
    document.cookie = 'csrftoken=token';
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (address, init) => {
      const path = String(address).replace('/api', '').split('?')[0] as string;
      const question = `${init?.method ?? 'GET'} ${path}`;
      if (this.offline) throw new TypeError('Failed to fetch');
      this.asked.push(question);
      const answer = this.instead?.(question) ?? this.answer(question, path, init?.body);
      await this.meanwhile?.(question);
      if (this.loseAnswerTo === question) {
        this.loseAnswerTo = null;
        throw new TypeError('Failed to fetch');
      }
      return answer;
    });
  }

  add(username: string | null, guest_id: string | null = null, secret = ''): Person {
    const person: Person = {
      me: {
        id: ++lastId,
        username,
        name: '',
        is_guest: !username,
        is_demo: false,
        has_google: false,
        language: 'en',
        daily_goal: 1,
      },
      guest_id,
      secret,
      workouts: new Map(),
      list: [],
      sessions: new Map(),
    };
    this.people.push(person);
    return person;
  }

  /** What was asked since the last time, without the questions that only look something up. */
  changes(): string[] {
    const changes = this.asked.filter((each) => !each.startsWith('GET'));
    this.asked = [];
    return changes;
  }

  private answer(question: string, path: string, raw: unknown): Response {
    if (path === '/health') return json(200, { ok: true });
    if (path === '/csrf') return nothing();
    const body: Body = typeof raw === 'string' ? JSON.parse(raw) : {};
    if (question === 'POST /auth/guest') return this.guest(body);
    if (question === 'POST /auth/sign-in') return this.signIn(body);
    if (question === 'POST /demo') {
      this.signedIn = this.add('demo-1');
      this.signedIn.me.is_demo = true;
      return json(200, this.signedIn.me);
    }
    if (question === 'POST /jessie') {
      return this.answers.jessie ? json(200, this.answers.jessie) : problem(503, 'resting');
    }
    if (!this.signedIn) return problem(401, 'signed_out');
    return this.mine(this.signedIn, question, path, body);
  }

  private guest({ id, secret }: Body): Response {
    const known = this.people.find((each) => each.guest_id === id);
    if (known && known === this.signedIn) return json(200, { me: known.me, created: false });
    if (known && !known.me.is_guest) return problem(409, 'saved');
    if (!known && this.signedIn?.me.is_guest) {
      Object.assign(this.signedIn, { guest_id: id, secret });
      return json(200, { me: this.signedIn.me, created: false });
    }
    this.signedIn = known ?? this.add(null, String(id), String(secret));
    return json(200, { me: this.signedIn.me, created: !known });
  }

  private signIn({ username, password }: Body): Response {
    const account = this.people.find((each) => each.me.username === username);
    if (!account || password !== 'right') return problem(400, 'wrong_sign_in');
    const guest = this.signedIn;
    if (guest?.me.is_guest) {
      for (const [id, workout] of guest.workouts) account.workouts.set(id, workout);
      for (const [id, session] of guest.sessions) account.sessions.set(id, session);
      account.list.push(...guest.list);
      account.guest_id = guest.guest_id;
      this.people = this.people.filter((each) => each !== guest);
    }
    this.signedIn = account;
    return json(200, account.me);
  }

  private mine(person: Person, question: string, path: string, body: Body): Response {
    const [, kind, id = '', part] = path.split('/');
    if (question === 'GET /bootstrap') {
      const inList = new Set(person.list.map((row) => row.workout_id));
      const all: Bootstrap = {
        me: person.me,
        workouts: [...person.workouts.values(), ...READY.filter(({ id }) => inList.has(id))],
        list: person.list,
        sessions: [...person.sessions.values()],
      };
      return json(200, all);
    }
    if (question === 'POST /auth/save') {
      Object.assign(person.me, { username: body.username, is_guest: false });
      return json(200, person.me);
    }
    if (question.startsWith('POST /auth/sign-out') || question === 'DELETE /me') {
      if (question === 'DELETE /me') this.people = this.people.filter((each) => each !== person);
      this.signedIn = null;
      return nothing();
    }
    if (question === 'PATCH /me') return json(200, Object.assign(person.me, body));
    if (path === '/list') {
      person.list = listOf(person, body);
      return json(200, person.list);
    }
    if (kind === 'sessions') return this.session(person, id, body as unknown as SessionIn);
    return this.workout(person, question, id, part, body);
  }

  private session(person: Person, id: string, { items, ended_at: _, ...rest }: SessionIn) {
    const done = items.reduce((sum, item) => sum + item.done_reps, 0);
    const target = items.reduce((sum, item) => sum + item.target_reps, 0);
    if (!person.sessions.has(id)) person.sessions.set(id, { ...rest, id, done, target });
    return json(200, person.sessions.get(id));
  }

  private workout(person: Person, question: string, id: string, part = '', body: Body = {}) {
    const old = person.workouts.get(id);
    if (question.startsWith('GET')) {
      return new Response('bytes', { headers: { 'Content-Type': 'image/webp' } });
    }
    if (part === 'photo') {
      if (!old) return problem(404, 'not_found');
      old.photo_url = question.startsWith('POST') ? `/api/workouts/${id}/photo?v=1` : null;
      return json(200, old);
    }
    if (question.startsWith('DELETE')) {
      person.workouts.delete(id);
      person.list = person.list.filter((row) => row.workout_id !== id);
      return nothing();
    }
    const workout = {
      ...{ id, mine: true },
      ...{ photo_url: old?.photo_url ?? null, suggested: null },
      ...{ name: String(body.name), description: String(body.description) },
      body_part: (body.body_part as string | undefined) ?? null,
    };
    if (!old) person.list.push({ workout_id: id, ...STARTING_NUMBERS });
    person.workouts.set(id, workout);
    return json(200, workout);
  }
}
