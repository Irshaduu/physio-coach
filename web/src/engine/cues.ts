import { lines, type Phrase, type PhraseId } from '../voice/lines';
import type { Cue, CueOptions, Item, Line } from './types';

const LAST_SPOKEN_ONE = 20; // longer Malayalam numbers do not fit into one second
const WORDS_A_SECOND = 2.5;
const WORDS_IN_A_NAME = 3; // names and descriptions are not in the steps, so these are guesses
const WORDS_IN_A_DESCRIPTION = 9;

const phrase = (id: PhraseId): Line => ({ say: 'phrase', id });
const number = (n: number): Line => ({ say: 'number', n });
const nameOf = (item: Item): Line => ({ say: 'name', workout_id: item.workout_id });

/** Turns the list into steps. */
export function buildCues(items: Item[], options: CueOptions): Cue[] {
  const cues: Cue[] = [];
  const person: Line = { say: 'person' };
  // A step of its own: the first workout's name and description are still to be read after it.
  if (options.firstSession) cues.push(spoken('intro', 0, 0, 0, [person, phrase('safety')]));
  for (const [index, item] of items.entries()) {
    if (index > 0) addBreak(cues, item, index, options.breakSeconds);
    cues.push(intro(item, index, index === 0 && !options.firstSession));
    for (let rep = 1; rep <= item.reps; rep++) addRep(cues, item, index, rep, options.pick);
  }
  const done: Line[] = [person, phrase('done')];
  cues.push(spoken('done', Math.max(0, items.length - 1), 0, 0, done));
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

function intro(item: Item, index: number, greets: boolean): Cue {
  const say: Line[] = [phrase('workout'), number(index + 1), nameOf(item)];
  if (item.description) say.push({ say: 'description', workout_id: item.workout_id });
  if (greets) say.unshift({ say: 'person' });
  return spoken('intro', index, 0, 0, say);
}

function addRep(cues: Cue[], item: Item, index: number, rep: number, pick: CueOptions['pick']) {
  const { reps, hold_seconds, rest_seconds } = item;
  const last = rep === reps;
  const rest = last ? 0 : rest_seconds;

  const ready = [phrase('rep'), number(rep)];
  if (rep % 4 === 0) ready.unshift(phrase(encouragement(item, rep, pick)));
  cues.push(spoken('ready', index, rep, 0, ready));

  cues.push(spoken('hold', index, rep, hold_seconds, [phrase('hold')]));
  for (let second = 1; second <= hold_seconds; second++) {
    const say = second <= LAST_SPOKEN_ONE || second % 10 === 0 ? [number(second)] : [];
    const counts = second === hold_seconds;
    cues.push({ ...timed('hold', index, rep, second, hold_seconds), say, counts });
  }

  cues.push(spoken('relax', index, rep, rest, [phrase(last ? 'last_relax' : 'relax')]));
  for (let second = rest; second >= 1; second--) {
    cues.push(timed('relax', index, rep, second, rest));
  }
}

function addBreak(cues: Cue[], next: Item, index: number, seconds: number) {
  cues.push(spoken('break', index, 0, seconds, [phrase('rest'), phrase('next_up'), nameOf(next)]));
  for (let second = seconds; second >= 1; second--) {
    cues.push(timed('break', index, 0, second, seconds));
  }
}

/** A line that fits how much of this workout is done, and names the knee only where it belongs. */
function encouragement(item: Item, rep: number, pick: CueOptions['pick']): PhraseId {
  const share = rep / item.reps;
  const when = share <= 0.4 ? 'early' : share <= 0.75 ? 'middle' : 'late';
  const fitting = (Object.keys(lines) as PhraseId[]).filter((id) => {
    const line: Phrase = lines[id];
    return line.when === when && (!line.body_part || line.body_part === item.body_part);
  });
  return fitting[pick(fitting.length)] as PhraseId;
}

function spoken(phase: Cue['phase'], item: number, rep: number, of: number, say: Line[]): Cue {
  return { phase, item, rep, second: 0, of, say, wait: 'voice', counts: false };
}

function timed(phase: Cue['phase'], item: number, rep: number, second: number, of: number): Cue {
  return { phase, item, rep, second, of, say: [], wait: 'clock', counts: false };
}

function words(line: Line): number {
  if (line.say === 'phrase') return lines[line.id].en.split(' ').length;
  if (line.say === 'name') return WORDS_IN_A_NAME;
  return line.say === 'description' ? WORDS_IN_A_DESCRIPTION : 1;
}
