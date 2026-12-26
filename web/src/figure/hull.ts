/** A round spot of the picture. */
export type Disc = { x: number; y: number; r: number };

const FULL = 2 * Math.PI;
const STEPS = 64;
const COS = Float64Array.from({ length: STEPS }, (_, step) => Math.cos((FULL * step) / STEPS));
const SIN = Float64Array.from({ length: STEPS }, (_, step) => Math.sin((FULL * step) / STEPS));

/** Exact enough for a fingertip from close by. */
export const round = (value: number) => Math.round(value * 100) / 100;
const spot = (x: number, y: number) => `${round(x)} ${round(y)}`;

/**
 * The outline of a rubber band around all discs, as a path of arcs and straight lines. `flat` presses
 * it down, as a shadow on the floor is.
 */
export function band(discs: Disc[], flat = 1): string {
  // In every direction one disc reaches furthest. Where that changes, the band leaves one disc in
  // a straight line for the next.
  const furthest = furthestIn(discs);
  const changes: { to: Disc; angle: number }[] = [];
  for (let step = 0; step < STEPS; step++) {
    const from = discs[furthest[step] as number] as Disc;
    const to = discs[furthest[(step + 1) % STEPS] as number] as Disc;
    if (from !== to) changes.push({ to, angle: leaving(from, to, (FULL * step) / STEPS) });
  }
  if (!changes.length) return whole(discs[furthest[0] as number] as Disc, flat);

  let path = '';
  for (const [index, { to, angle }] of changes.entries()) {
    const end = (changes[(index + 1) % changes.length] as { angle: number }).angle;
    const turn = (end - angle + 2 * FULL) % FULL;
    const at = (a: number) => spot(to.x + to.r * Math.cos(a), (to.y + to.r * Math.sin(a)) * flat);
    path += `${path ? 'L' : 'M'}${at(angle)}`;
    path += `A${round(to.r)} ${round(to.r * flat)} 0 ${turn > Math.PI ? 1 : 0} 1 ${at(end)}`;
  }
  return `${path}Z`;
}

/**
 * For each step around the circle, the disc that reaches furthest there. This is where most of the
 * time goes when the coach moves, sixty times a second, so it is written for speed.
 */
function furthestIn(discs: Disc[]): Uint8Array {
  const found = new Uint8Array(STEPS);
  const count = discs.length;
  for (let step = 0; step < STEPS; step++) {
    const c = COS[step] as number;
    const s = SIN[step] as number;
    let best = 0;
    let reach = Number.NEGATIVE_INFINITY;
    for (let index = 0; index < count; index++) {
      const disc = discs[index] as Disc;
      const far = disc.x * c + disc.y * s + disc.r;
      if (far <= reach) continue;
      best = index;
      reach = far;
    }
    found[step] = best;
  }
  return found;
}

/** The direction in which both discs reach equally far, at this step or just after it. */
function leaving(from: Disc, to: Disc, near: number): number {
  const [x, y] = [to.x - from.x, to.y - from.y];
  const far = Math.hypot(x, y) || 1;
  const middle = Math.atan2(y, x);
  const open = Math.acos(Math.max(-1, Math.min(1, (from.r - to.r) / far)));
  const away = (angle: number) => {
    const by = (angle - near + 2 * FULL) % FULL;
    return Math.min(by, FULL - by);
  };
  const [one, other] = [middle - open, middle + open];
  return away(one) < away(other) ? one : other;
}

function whole({ x, y, r }: Disc, flat: number): string {
  // Both halves from the same numbers, or rounding would make them bulge.
  const [wide, high] = [round(r), round(r * flat)];
  const half = (way: 1 | -1) => `a${wide} ${high} 0 1 1 ${round(2 * wide * way)} 0`;
  return `M${spot(x - wide, y * flat)}${half(1)}${half(-1)}Z`;
}

/** A path along points; closed for a surface. */
export function along(points: readonly { x: number; y: number }[], closed = false): string {
  const path = points.map(({ x, y }, index) => `${index ? 'L' : 'M'}${spot(x, y)}`).join('');
  return closed ? `${path}Z` : path;
}

/** A soft line through points. */
export function curve(points: readonly { x: number; y: number }[]): string {
  const [first, ...rest] = points;
  if (!first) return '';
  let path = `M${spot(first.x, first.y)}`;
  for (const [index, point] of rest.entries()) {
    const next = rest[index + 1];
    if (!next) path += `L${spot(point.x, point.y)}`;
    else
      path += `Q${spot(point.x, point.y)} ${spot((point.x + next.x) / 2, (point.y + next.y) / 2)}`;
  }
  return path;
}
