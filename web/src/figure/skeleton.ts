import {
  add,
  type Bend,
  bent,
  cos,
  cross,
  dot,
  type Frame,
  go,
  length,
  mul,
  sin,
  spin,
  square,
  sub,
  unit,
  type V,
} from './math.ts';
import type { Arm, Fingers, JointName, Leg, Place, Pose } from './pose.ts';

/** The measures of the figure, in metres. It is 1.62 tall. */
export const BODY = {
  hipWide: 0.086,
  hipDrop: 0.03,
  thigh: 0.42,
  shin: 0.4,
  ankle: 0.066,
  ball: 0.135,
  toe: 0.062,
  heel: 0.045,
  belly: 0.11,
  ribs: 0.13,
  chest: 0.15,
  shoulderWide: 0.158,
  shoulderDrop: 0.028,
  upperArm: 0.275,
  foreArm: 0.24,
  palm: 0.075,
  neck: 0.062,
  head: 0.112,
};

export type Joints = Record<JointName, V>;
export type Side = 'L' | 'R';
/** Which way a hand points: along the fingers, to the thumb, out of the palm. */
export type HandFrame = { along: V; thumb: V; palm: V; fist: number; fingers?: Fingers };
/** Which way a foot points: along the toes, up from the sole, and the toes' own direction. */
export type FootFrame = { along: V; up: V; toes: V };

export type Skeleton = {
  at: Joints;
  frames: { hips: Frame; waist: Frame; chest: Frame; top: Frame; neck: Frame; head: Frame };
  hands: Record<Side, HandFrame>;
  feet: Record<Side, FootFrame>;
  /** Which way the knees face, for the shape of the leg. */
  knees: Record<Side, V>;
  belly: number;
};

const UP: V = [0, 1, 0];
const NONE: Bend = [0];
const halfOf = ([a, b = 0, c = 0]: Bend): Bend => [a / 2, b / 2, c / 2];

export function solve(pose: Pose): Skeleton {
  let hips: Frame = { l: [1, 0, 0], u: UP, f: [0, 0, 1] };
  hips = bent(hips, [0, 0, pose.face ?? 0]);
  hips = bent(hips, [pose.tip ?? 0, pose.roll ?? 0, pose.spin ?? 0]);
  const waist = bent(hips, halfOf(pose.back ?? NONE));
  const chest = bent(hips, pose.back ?? NONE);
  const top = bent(chest, pose.chest ?? NONE);
  const neck = bent(top, pose.neck ?? NONE);
  const head = bent(neck, pose.head ?? NONE);

  const at = { hips: pose.hips ?? [0, 0, 0] } as Joints;
  at.waist = go(at.hips, [waist.u, BODY.belly]);
  at.chest = go(at.waist, [chest.u, BODY.ribs]);
  at.neck = go(at.chest, [top.u, BODY.chest]);
  // A relaxed neck leans a little to the front.
  at.head = go(at.neck, [spin(neck.u, neck.l, 14), BODY.neck], [head.u, BODY.head]);

  const skeleton = {
    at,
    frames: { hips, waist, chest, top, neck, head },
    hands: {},
    feet: {},
    knees: {},
    belly: pose.belly ?? 0,
  } as Skeleton;
  if (pose.pin) {
    // The spine is there now, so the whole of it can be put where one of its joints has to be.
    const by = sub(pose.pin.to, at[pose.pin.joint]);
    for (const joint of ['hips', 'waist', 'chest', 'neck', 'head'] as const) {
      at[joint] = add(at[joint], by);
    }
  }
  for (const side of ['L', 'R'] as const) {
    solveLeg(skeleton, side, pose[`leg${side}`] ?? { raise: 0 });
  }
  for (const side of ['L', 'R'] as const) {
    const [up, front] = pose[`shoulder${side}`] ?? [0, 0];
    at[`shoulder${side}`] = go(
      at.neck,
      [top.l, side === 'L' ? BODY.shoulderWide : -BODY.shoulderWide],
      [top.u, up - BODY.shoulderDrop],
      [top.f, front],
    );
    solveArm(skeleton, side, pose[`arm${side}`] ?? { raise: 7, to: 60, bend: 12 });
  }
  return skeleton;
}

/** A direction that went up from hanging, and the front as it was carried along. */
function lifted({ l, u, f }: Frame, side: Side, raise: number, to: number): { way: V; front: V } {
  const out = side === 'L' ? l : mul(l, -1);
  const level = add(mul(f, cos(to)), mul(out, sin(to)));
  const down = mul(u, -1);
  const axis = unit(cross(down, level));
  return { way: spin(down, axis, raise), front: spin(f, axis, raise) };
}

function solveArm({ at, frames, hands }: Skeleton, side: Side, arm: Arm): void {
  const out = side === 'L' ? 1 : -1;
  const shoulder = at[`shoulder${side}`];
  let upper: V;
  let fore: V;
  let thumb: V;
  if ('hand' in arm) {
    const reach = joined(
      shoulder,
      placeOf(at, arm.hand),
      BODY.upperArm,
      BODY.foreArm,
      arm.elbow ?? mul(frames.top.u, -1),
    );
    upper = reach.first;
    fore = reach.second;
    thumb = square(arm.thumb ?? UP, fore, frames.top.f);
  } else {
    const { way, front } = lifted(frames.top, side, arm.raise, arm.to ?? 0);
    const towards = spin(front, way, -(arm.turn ?? 0) * out);
    upper = way;
    fore = add(mul(way, cos(arm.bend ?? 0)), mul(towards, sin(arm.bend ?? 0)));
    const rest = add(mul(towards, cos(arm.bend ?? 0)), mul(way, -sin(arm.bend ?? 0)));
    thumb = spin(rest, fore, -(arm.palm ?? 0) * out);
  }
  at[`elbow${side}`] = go(shoulder, [upper, BODY.upperArm]);
  at[`wrist${side}`] = go(at[`elbow${side}`], [fore, BODY.foreArm]);

  // The palm looks to the body when the arm hangs and the thumb points to the front.
  let palm = mul(cross(fore, thumb), out);
  let along = 'hand' in arm && arm.along ? unit(arm.along) : fore;
  if ('hand' in arm && arm.along) {
    thumb = square(thumb, along, frames.top.u);
    palm = mul(cross(along, thumb), out);
  }
  const [bend, sideways = 0] = arm.wrist ?? [0];
  along = add(mul(along, cos(bend)), mul(palm, sin(bend)));
  palm = unit(sub(palm, mul(along, dot(palm, along))));
  along = add(mul(along, cos(sideways)), mul(thumb, sin(sideways)));
  thumb = square(thumb, along, palm);
  hands[side] = { along, thumb, palm, fist: arm.fist ?? 0.12, fingers: arm.fingers };
  at[`palm${side}`] = go(at[`wrist${side}`], [along, BODY.palm]);
  // The middle of the closed hand: a stick, a band or a bottle goes through here.
  at[`grip${side}`] = go(at[`wrist${side}`], [along, 0.085], [palm, 0.034]);
}

function solveLeg({ at, frames, feet, knees }: Skeleton, side: Side, leg: Leg): void {
  const { hips } = frames;
  const out = side === 'L' ? 1 : -1;
  const hip = go(at.hips, [hips.l, out * BODY.hipWide], [hips.u, -BODY.hipDrop]);
  at[`hip${side}`] = hip;
  let thigh: V;
  let shin: V;
  let knee: V;
  let along: V;
  let up: V;
  if ('stand' in leg) {
    // Somebody on their back has the feet away from the head and the knees up.
    const lies = Math.abs(hips.u[1]) < 0.7;
    const ahead = lies ? mul(hips.u, -1) : hips.f;
    const flat = spin(unit([ahead[0], 0, ahead[2]]), UP, (leg.out ?? 6) * out);
    const bends = leg.knee ?? (lies ? hips.f : flat);
    const across = cross(UP, flat);
    along = spin(flat, across, (leg.heel ?? 0) - (leg.toe ?? 0));
    up = cross(along, across);
    const floor = placeOf(at, leg.stand);
    // The heel goes up over the ball of the foot, the toes go up over the heel.
    const point = leg.heel ? BODY.ball : -BODY.heel;
    const pivot = go(floor, [flat, point]);
    const ankle = go(pivot, [along, -point], [up, BODY.ankle]);
    const reach = joined(hip, ankle, BODY.thigh, BODY.shin, bends);
    thigh = reach.first;
    shin = reach.second;
    knee = square(bends, thigh, UP);
  } else {
    if ('ankle' in leg) {
      const reach = joined(hip, placeOf(at, leg.ankle), BODY.thigh, BODY.shin, leg.knee);
      thigh = reach.first;
      shin = reach.second;
      knee = square(leg.knee, thigh, hips.f);
    } else {
      const { way, front } = lifted(hips, side, leg.raise, leg.to ?? 0);
      const bend = leg.bend ?? 0;
      thigh = way;
      knee = spin(front, way, -(leg.turn ?? 0) * out);
      shin = add(mul(way, cos(bend)), mul(knee, -sin(bend)));
    }
    // The foot starts square to the shin, on the side to which the knee looks.
    const foot = leg.foot ?? 0;
    // Turned with the shin, so that it is right for a knee that is bent all the way, too.
    const ahead = add(mul(knee, dot(thigh, shin)), mul(thigh, -dot(knee, shin)));
    along = add(mul(ahead, cos(foot)), mul(shin, -sin(foot)));
    up = add(mul(shin, -cos(foot)), mul(ahead, -sin(foot)));
  }
  at[`knee${side}`] = go(hip, [thigh, BODY.thigh]);
  at[`ankle${side}`] = go(at[`knee${side}`], [shin, BODY.shin]);
  const sole = go(at[`ankle${side}`], [up, 0.03 - BODY.ankle]);
  const across = cross(up, along);
  const lift = (leg.toes ?? 0) + ('stand' in leg && leg.heel ? leg.heel : 0);
  const toes = spin(along, across, -lift);
  at[`heel${side}`] = go(sole, [along, -BODY.heel]);
  at[`ball${side}`] = go(sole, [along, BODY.ball]);
  at[`toe${side}`] = go(at[`ball${side}`], [toes, BODY.toe]);
  feet[side] = { along, up, toes };
  knees[side] = knee;
}

/** Two bones that reach for a place. If it is too far away, they point to it. */
function joined(from: V, to: V, first: number, second: number, hint: V): { first: V; second: V } {
  const way = sub(to, from);
  const far = Math.min(length(way), (first + second) * 0.9995);
  const ahead = unit(way);
  const aside = square(hint, ahead, [0.3, 0.2, 1]);
  const angle = Math.acos(clamp((first ** 2 + far ** 2 - second ** 2) / (2 * first * far)));
  const one = add(mul(ahead, Math.cos(angle)), mul(aside, Math.sin(angle)));
  const middle = go(from, [one, first]);
  return { first: one, second: unit(sub(go(from, [ahead, far]), middle)) };
}

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

export function placeOf(at: Joints, place: Place): V {
  if ('joint' in place) return add(at[place.joint], place.plus ?? [0, 0, 0]);
  return place;
}
