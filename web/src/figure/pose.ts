import type { Bend, V } from './math.ts';

/**
 * How somebody holds their body. Angles are in degrees, places in metres. L and R are the figure's
 * own left and right. Whatever is left out is relaxed.
 */
export type Pose = {
  /** The middle of the hips. Standing: 0.92 above the floor. */
  hips?: V;
  /** Or the place of another joint of the back, such as the neck when it lies on the floor. */
  pin?: { joint: 'waist' | 'chest' | 'neck' | 'head'; to: V };
  /** Which way it looks: 0 to the viewer, 90 to the right of the picture, 180 away. */
  face?: number;
  /** Tips the whole body: 90 lies on the front, -90 on the back. */
  tip?: number;
  /** Tips it to its left side: 90 lies on the left side, -90 on the right side. */
  roll?: number;
  /** Turns it around its own length, for lying half on the back. */
  spin?: number;
  /** The lower and the upper back, the neck and the head. Each starts from the one before. */
  back?: Bend;
  chest?: Bend;
  neck?: Bend;
  head?: Bend;
  /** How far the belly comes out while breathing in, from 0 to 1. */
  belly?: number;
  /** Shoulders: up, to the front, in metres. */
  shoulderL?: readonly [up: number, front: number];
  shoulderR?: readonly [up: number, front: number];
  armL?: Arm;
  armR?: Arm;
  legL?: Leg;
  legR?: Leg;
};

/** The three joints of a finger, in degrees: at the knuckle, in the middle, at the tip. */
export type Bones = readonly [number, number, number];
/** A place in the hand, in metres: from the wrist to the fingers, to the thumb's side, over the palm. */
export type InHand = readonly [far: number, out: number, up: number];

/** Every finger by itself, for the exercises of the hand. */
export type Fingers = {
  /** 0 holds them together, 1 opens them wide. */
  spread?: number;
  /** The index, middle, ring and little finger. */
  bend?: readonly Bones[];
  /** Where the tip of the thumb is. */
  thumb?: InHand;
};

/** The hand: bent to the palm (+) or back (-), to the thumb's side, and how far the fist closes. */
type Hand = {
  wrist?: readonly [bend: number, side?: number];
  fist?: number;
  fingers?: Fingers;
};

export type Arm = Hand &
  (
    | {
        /** Up from hanging: 90 is level, 180 beside the ear. */
        raise: number;
        /** In which direction: 0 to the front, 90 to the side, 180 to the back, -30 across. */
        to?: number;
        /** The bent forearm points: 0 to the front, 80 out to the side, -80 in, across the belly. */
        turn?: number;
        bend?: number;
        /** Turns the palm: 0 to the body, 90 to the front (thumb out), -90 to the back. */
        palm?: number;
      }
    | {
        /** Where the wrist is. A joint's name with a distance from it is a place, too. */
        hand: Place;
        /** Where the elbow points. */
        elbow?: V;
        /** Where the thumb points. */
        thumb?: V;
        /** Where the hand points, if not along the forearm. */
        along?: V;
      }
  );

export type Leg =
  | {
      /** Up from hanging: 90 as on a chair. */
      raise: number;
      /** In which direction: 0 to the front, 90 to the side, 180 to the back. */
      to?: number;
      /** Turns the knee out (+) or in (-). */
      turn?: number;
      bend?: number;
      /** Toes up to the shin (+) or pointed away (-). 0 as when standing. */
      foot?: number;
      toes?: number;
    }
  | {
      /** The point of the floor (or step) under the ankle. */
      stand: Place;
      /** Which way the toes point, compared with the body: + is out. */
      out?: number;
      /** Lifts the heel, over the ball of the foot; or the toes, over the heel. */
      heel?: number;
      toe?: number;
      /** Where the knee points, if not over the toes. */
      knee?: V;
      toes?: number;
    }
  | {
      /** Where the ankle is, for a leg that does not stand. */
      ankle: Place;
      /** Where the knee points. */
      knee: V;
      foot?: number;
      toes?: number;
    };

export type Place = V | { joint: JointName; plus?: V };

export type JointName =
  | 'hips'
  | 'waist'
  | 'chest'
  | 'neck'
  | 'head'
  | `${'shoulder' | 'elbow' | 'wrist' | 'palm' | 'hip' | 'knee' | 'ankle' | 'ball' | 'toe' | 'heel'}${'L' | 'R'}`;

/** Something between two poses. Both must describe each arm and leg in the same way. */
export function between(from: Pose, to: Pose, t: number): Pose {
  if (t <= 0) return from;
  if (t >= 1) return to;
  return blend(from, to, t) as Pose;
}

function blend(a: unknown, b: unknown, t: number): unknown {
  if (typeof a === 'number' || typeof b === 'number') {
    return ((a as number) ?? 0) * (1 - t) + ((b as number) ?? 0) * t;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    const [from, to] = [(a as unknown[]) ?? [], (b as unknown[]) ?? []];
    const count = Math.max(from.length, to.length);
    return Array.from({ length: count }, (_, index) => blend(from[index], to[index], t));
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return Object.fromEntries(
      [...keys].map((key) => [
        key,
        blend((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], t),
      ]),
    );
  }
  return a ?? b;
}
