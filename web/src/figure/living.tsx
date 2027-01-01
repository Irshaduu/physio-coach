import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import { bestView } from './best-view';
import { keepSharp } from './keep-sharp';
import { paint } from './paint';
import { picture, type Scene } from './scene';

/**
 * What the figure does. `rest`: goes to the start position. `hold`: goes to the held one and stays
 * there; exercises that move go on moving instead. `show`: shows the whole exercise some times.
 */
export type Act = 'rest' | 'hold' | 'show';

type LivingProps = {
  scene: Scene;
  act: Act;
  /** How long it is held, for exercises that move slowly all the time. */
  seconds?: number;
  /** As large as this stage allows, instead of as in the lists. Not together with turning. */
  fills?: boolean;
  /** Lets people turn the figure and look at it from the side. Its name for screen readers. */
  turnName?: string;
  className?: string;
};

const TO_MOVE = 900; // from one position to the other
const PACE = { back: 3200, round: 4200 }; // once there and back, once around
const SHOWN = 6; // times, then it rests: nothing runs for ever
const STAY = 1300; // in each position while it shows the exercise
/**
 * The first moments of the app belong to its first screen, and to the browser: Chromium looks for a new
 * version only when a page was calm for a moment. Without that it took half a minute, and who closed the
 * app before never got it.
 */
const OPENING = 2500;
const WIDEST = 60;
const SLOW = 8; // milliseconds for one picture: an old phone

const smooth = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

type Place = {
  t: number;
  /** Nothing moves any more from here on. */
  rests: boolean;
  /** For so many milliseconds nothing moves. */
  stays?: number;
};

/** Where the figure is after so many milliseconds. */
function placeAt(
  { moves, pace, turns }: Scene,
  { act, seconds, from }: { act: Act; seconds: number; from: number },
  ms: number,
): Place {
  const go = (to: number, time = TO_MOVE) => {
    const part = Math.min(1, ms / time);
    return { t: from + (to - from) * smooth(part), rests: part === 1 };
  };
  // Around a circle the end is the beginning: from its second half that way is the shorter one.
  if (act === 'rest') return go(moves === 'round' && from > 0.5 ? 1 : 0);
  const over = act === 'show' && ms > SHOWN * (pace ?? (TO_MOVE + STAY) * 2);
  if (moves === 'back') {
    // From wherever it is, on into the swing.
    const start = Math.acos(1 - 2 * from) / (2 * Math.PI);
    const t = (1 - Math.cos(2 * Math.PI * (start + ms / (pace ?? PACE.back)))) / 2;
    return { t, rests: over && t > 0.99 };
  }
  if (moves === 'round') {
    const once = pace ?? PACE.round;
    const half = act === 'show' ? (SHOWN * once) / 2 : seconds * 500;
    const gone = turns && ms > half ? 2 * half - ms : ms;
    const t = (((from + gone / once) % 1) + 1) % 1;
    return { t, rests: over && t < 0.02 };
  }
  if (act === 'hold') return moves === 'slow' ? go(1, seconds * 1000) : go(1);
  // Shows it: goes there, stays, comes back, stays.
  const once = TO_MOVE + STAY;
  const turn = Math.floor(ms / once);
  const gone = ms % once;
  const part = smooth(Math.min(1, gone / TO_MOVE));
  const t = turn % 2 ? 1 - part : (turn ? 0 : from) + (1 - (turn ? 0 : from)) * part;
  return { t, rests: over && t === 1, stays: gone < TO_MOVE ? 0 : once - gone };
}

/** The coach shows an exercise. Painted only while something moves and somebody can see it. */
export function Living(props: LivingProps) {
  const { scene, act, seconds = 5, fills, turnName, className = '' } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const place = useRef(0); // where the figure is now, from 0 to 1
  const [turn, setTurn] = useState(0);
  const latest = useRef(turn);
  const draw = useRef(() => {});

  // biome-ignore lint/correctness/useExhaustiveDependencies: another scene starts at its beginning
  useEffect(() => {
    place.current = 0;
  }, [scene]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;
    let stop: (() => void) | null = null; // the next picture, when there will be one
    let visible = true;
    let begun: number | null = null;
    const from = place.current;
    const still = calm() || scene.poses.length < 2; // or there is nothing to move to

    draw.current = () => {
      const { width, height } = element;
      const now = picture(scene, place.current, latest.current);
      const isLarge = fills && width && height;
      const shown = isLarge ? { ...now, box: bestView(scene, width, height) } : now;
      paint(context, shown, [width, height]);
    };
    let slow = false;
    let skipped = false;
    const next = (after = 0) => {
      if (after > 0) {
        const timer = setTimeout(next, after);
        stop = () => clearTimeout(timer);
      } else {
        const frame = requestAnimationFrame(step);
        stop = () => cancelAnimationFrame(frame);
      }
    };
    const step = (now: number) => {
      stop = null;
      begun ??= now;
      skipped = slow && !skipped;
      if (skipped) return next(); // half as many pictures, so that every tap stays quick
      const { t, rests, stays } = placeAt(scene, { act, seconds, from }, now - begun);
      place.current = t;
      const before = performance.now();
      draw.current();
      slow = performance.now() - before > SLOW;
      if (!rests && visible) next(stays);
    };
    if (still) place.current = act === 'rest' ? 0 : 1;
    const letGo = keepSharp(element, () => draw.current());
    const sight = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      if (visible && !stop && !still) next(act === 'show' ? OPENING - performance.now() : 0);
    });
    sight.observe(element);
    return () => {
      stop?.();
      letGo();
      sight.disconnect();
    };
  }, [scene, act, seconds, fills]);

  useEffect(() => {
    latest.current = turn;
    draw.current();
  }, [turn]);

  const view = <canvas ref={canvas} className="block size-full" />;
  if (!turnName) {
    return (
      <div aria-hidden="true" className={className}>
        {view}
      </div>
    );
  }
  return (
    <Turn name={turnName} turn={turn} onTurn={setTurn} className={className}>
      {view}
    </Turn>
  );
}

type TurnProps = {
  name: string;
  turn: number;
  onTurn: (turn: number) => void;
  className: string;
  children: React.ReactNode;
};

/** Turning with a finger, a mouse or the keys of a slider. To the right the number grows. */
function Turn({ name, turn, onTurn, className, children }: TurnProps) {
  const held = useRef<{ x: number; turn: number } | null>(null);
  const to = (next: number) => onTurn(Math.round(Math.max(-WIDEST, Math.min(WIDEST, next))));
  const move = (event: PointerEvent) => {
    if (held.current) to(held.current.turn - (event.clientX - held.current.x) * 0.45);
  };
  const press = (event: KeyboardEvent) => {
    const [left, right] = [turn + 10, turn - 10];
    const next = {
      ...{ ArrowLeft: left, ArrowDown: left, ArrowRight: right, ArrowUp: right },
      ...{ Home: WIDEST, End: -WIDEST },
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    to(next);
  };
  const letGo = () => {
    held.current = null;
  };
  return (
    <div
      role="slider"
      aria-label={name}
      aria-valuemin={-WIDEST}
      aria-valuemax={WIDEST}
      aria-valuenow={-turn}
      tabIndex={0}
      onKeyDown={press}
      onPointerDown={(event) => {
        held.current = { x: event.clientX, turn };
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }}
      onPointerMove={move}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      className={`cursor-grab touch-pan-y select-none active:cursor-grabbing ${className}`}
    >
      {children}
    </div>
  );
}
