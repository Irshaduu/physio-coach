/** A point or a direction, in metres: x to the right of the picture, y up, z towards the viewer. */
export type V = readonly [number, number, number];

export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V, by: number): V => [a[0] * by, a[1] * by, a[2] * by];
export const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const length = (a: V): number => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V): V => mul(a, 1 / (length(a) || 1));
export const mix = (a: V, b: V, t: number): V => add(mul(a, 1 - t), mul(b, t));
/** From a point along several directions: go(p, [up, 0.1], [front, 0.02]) */
export const go = (from: V, ...steps: [V, number][]): V =>
  steps.reduce((at, [way, far]) => add(at, mul(way, far)), from);

export const sin = (degrees: number) => Math.sin((degrees * Math.PI) / 180);
export const cos = (degrees: number) => Math.cos((degrees * Math.PI) / 180);

/** Turns a direction around an axis, by the right-hand rule. */
export function spin(v: V, axis: V, degrees: number): V {
  const [c, s] = [cos(degrees), sin(degrees)];
  return add(add(mul(v, c), mul(cross(axis, v), s)), mul(axis, dot(axis, v) * (1 - c)));
}

/** The part of a direction that is square to another one, or the spare one if nothing is left. */
export function square(v: V, to: V, spare: V): V {
  const rest = sub(v, mul(to, dot(v, to)));
  return length(rest) > 0.05 ? unit(rest) : unit(sub(spare, mul(to, dot(spare, to))));
}

/** Which way the left, the top and the front of a part of the body point. */
export type Frame = { l: V; u: V; f: V };

/** How far a part bends to the front, to its left side, and turns to its left. */
export type Bend = readonly [front: number, side?: number, turn?: number];

export function bent(frame: Frame, [front, side = 0, turn = 0]: Bend): Frame {
  let { l, u, f } = frame;
  u = spin(u, l, front);
  f = spin(f, l, front);
  u = spin(u, f, -side);
  l = spin(l, f, -side);
  l = spin(l, u, turn);
  f = spin(f, u, turn);
  return { l, u, f };
}
