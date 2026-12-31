import { coach as english } from '../text/en/coach';
import { COUNTED, lineFor, type Moment, type Phrase, phraseText } from '../voice/lines';
import type { Cue, CueOptions, Item, Line } from './types';

const WORDS_A_SECOND = 2.5;
const WORDS_IN_A_NAME = 3; // names and descriptions are not in the steps, so these are guesses
const WORDS_IN_A_DESCRIPTION = 25;
const SWITCH_SECONDS = 5; // to turn around, or to take the other hand
const HALF_FROM = 6; // times; fewer are over before half of them is worth a word
const LAST_FROM = 3;

/** How often it is done in all. */
export const repsOf = ({ reps, both_sides }: Item): number => (both_sides ? 2 * reps : reps);

const phrase = (what: Phrase): Line => ({ say: 'phrase', phrase: what });
const shown = (what: Phrase): Line => ({ say: 'phrase', phrase: what, shown: true });
/** What the coach says about an exercise. Of somebody's own one there is no sound. */
const nameOf = ({ workout_id, own }: Item): Line =>
  own ? phrase('own') : { say: 'name', workout_id };

/** Gives the next kind word for a moment. */
type Pack = (moment: Moment) => Phrase;

/** Turns the list into steps. The same list always gives the same steps. */
export function buildCues(items: Item[], options: CueOptions): Cue[] {
  const cues: Cue[] = [];
  const uses = new Map<Moment, number>();
  const pack: Pack = (moment) => {
    const use = uses.get(moment) ?? 0;
    uses.set(moment, use + 1);
    return lineFor(moment, options.session, use);
  };
  const isFirst = options.session === 0;
  // A step of its own: the first exercise's name and description are still to be read after it.
  const hello = [shown('introduction'), phrase('safety')];
  if (isFirst) cues.push(spoken('intro', 0, 0, 0, hello));
  for (const [index, item] of items.entries()) {
    if (index > 0) addBreak(cues, item, index, options.breakSeconds);
    const about = intro(item, index);
    if (!index && !isFirst) about.say.unshift(phrase(pack('start')));
    cues.push(about);
    const isEnd = index === items.length - 1;
    for (let nth = 1; nth <= repsOf(item); nth++) {
      if (nth === item.reps + 1) addSwitch(cues, item, index);
      addRep(cues, { item, index, nth, isEnd }, pack);
    }
  }
  cues.push(spoken('done', Math.max(0, items.length - 1), 0, 0, [phrase(pack('end'))]));
  return cues;
}

/** Where Skip goes from this step: the next workout's intro, or the end. */
export function skipFrom(cues: Cue[], index: number): number {
  const from = cues[index];
  const next = cues.findIndex(
    ({ phase, item }, at) =>
      at > index && phase === 'intro' && (from?.phase !== 'intro' || item > from.item),
  );
  return next === -1 ? cues.length - 1 : next;
}

/** The time left from this step: the timed steps, plus speech at 2.5 words a second. */
export function secondsLeft(cues: Cue[], index: number): number {
  let seconds = 0;
  for (let at = index; at < cues.length; at++) {
    const cue = cues[at] as Cue;
    if (cue.wait === 'clock') seconds += 1;
    else for (const line of cue.say) seconds += words(line) / WORDS_A_SECOND;
  }
  return Math.round(seconds);
}

function intro(item: Item, index: number): Cue {
  const say: Line[] = [{ say: 'exercise', n: index + 1 }, nameOf(item)];
  if (item.description && !item.own) {
    say.push({ say: 'description', workout_id: item.workout_id });
  }
  return spoken('intro', index, 0, 0, say);
}

type Rep = {
  item: Item;
  index: number;
  nth: number; // counts on after changing sides. The coach counts each side from one
  isEnd: boolean; // the last exercise
};

function addRep(cues: Cue[], { item, index, nth, isEnd }: Rep, pack: Pack) {
  const { reps, hold_seconds, rest_seconds, moves } = item;
  const side = nth > reps ? 2 : 1;
  const rep = side === 2 ? nth - reps : nth;
  const at = { side, done: nth } as const;
  const isLast = nth === repsOf(item);
  const rest = rep === reps ? 0 : rest_seconds;

  const ready: Line[] = [{ say: 'time', n: rep }];
  if (rep === reps && reps >= LAST_FROM) {
    ready[0] = shown(isLast ? 'last_one' : 'last_on_side');
  } else if (reps >= HALF_FROM && rep === Math.floor(reps / 2) + 1) {
    ready.unshift(shown(pack('half')));
  }
  cues.push({ ...spoken('ready', index, rep, 0, ready), side, done: nth - 1 });

  const go = moves === 'slow' ? 'slowly' : moves ? 'go' : 'hold';
  cues.push({ ...spoken('hold', index, rep, hold_seconds, [phrase(go)]), side, done: nth - 1 });
  for (let second = 1; second <= hold_seconds; second++) {
    const say: Line[] = COUNTED.includes(second) ? [{ say: 'count', n: second }] : [];
    const counts = second === hold_seconds;
    const done = counts ? nth : nth - 1;
    cues.push({ ...timed('hold', index, rep, second, hold_seconds), say, counts, side, done });
  }

  const relax = [phrase('relax')];
  if (isLast && !isEnd) relax.push(shown(pack('over')));
  cues.push({ ...spoken('relax', index, rep, rest, relax), ...at });
  for (let second = rest; second >= 1; second--) {
    cues.push({ ...timed('relax', index, rep, second, rest), ...at });
  }
}

function addSwitch(cues: Cue[], item: Item, index: number) {
  const at = { side: 2, done: item.reps } as const;
  const say = [phrase('other_side')];
  cues.push({ ...spoken('switch', index, 0, SWITCH_SECONDS, say), ...at });
  for (let second = SWITCH_SECONDS; second >= 1; second--) {
    cues.push({ ...timed('switch', index, 0, second, SWITCH_SECONDS), ...at });
  }
}

function addBreak(cues: Cue[], next: Item, index: number, seconds: number) {
  cues.push(spoken('break', index, 0, seconds, [phrase('next'), nameOf(next)]));
  for (let second = seconds; second >= 1; second--) {
    cues.push(timed('break', index, 0, second, seconds));
  }
}

const START = { side: 1, done: 0, counts: false } as const;

function spoken(phase: Cue['phase'], item: number, rep: number, of: number, say: Line[]): Cue {
  return { ...START, phase, item, rep, second: 0, of, say, wait: 'voice' };
}

function timed(phase: Cue['phase'], item: number, rep: number, second: number, of: number): Cue {
  return { ...START, phase, item, rep, second, of, say: [], wait: 'clock' };
}

function words(line: Line): number {
  if (line.say === 'phrase') return phraseText(line.phrase, english).split(' ').length;
  if (line.say === 'name') return WORDS_IN_A_NAME;
  if (line.say === 'description') return WORDS_IN_A_DESCRIPTION;
  return line.say === 'nothing' ? line.seconds * WORDS_A_SECOND : 2;
}
