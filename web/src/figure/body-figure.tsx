import { useEffect, useRef } from 'react';
import { paint } from './paint';
import { type Feel, picture, type Scene } from './scene';

const BODY: Scene = {
  poses: [
    {
      hips: [0, 0.914, 0],
      legL: { stand: [0.115, 0, 0], out: 12 },
      legR: { stand: [-0.115, 0, 0], out: 12 },
      armL: { raise: 17, to: 80, bend: 10, palm: 40 },
      armR: { raise: 17, to: 80, bend: 10, palm: 40 },
    },
  ],
  view: { down: 3 },
  frame: { at: [0, 0.85], wide: 2.4 },
};

const both = (joint: 'shoulder' | 'elbow' | 'palm' | 'hip' | 'knee', r: number): Feel[] => [
  { joint: `${joint}L`, r },
  { joint: `${joint}R`, r },
];
/** Where each part of the body glows when it is chosen. */
const SPOTS: Record<string, Feel[]> = {
  neck: [{ joint: 'neck', plus: [0, 0.03, 0], r: 0.13 }],
  shoulder: both('shoulder', 0.13),
  elbow: both('elbow', 0.12),
  hand: both('palm', 0.13),
  'upper-back': [{ joint: 'chest', plus: [0, 0.06, 0], r: 0.19 }],
  'lower-back': [{ joint: 'waist', r: 0.17 }],
  hip: both('hip', 0.14),
  knee: both('knee', 0.14),
  foot: [
    { joint: 'ankleL', r: 0.13 },
    { joint: 'ankleR', r: 0.13 },
  ],
  balance: [{ joint: 'waist', plus: [0, 0.05, 0], r: 0.26 }],
};
const BEHIND = ['upper-back', 'lower-back'];
const TO_TURN = 650;

/** The coach from the front; for the back it turns around. The chosen part glows. */
export function BodyFigure({ part, className = '' }: { part: string | null; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const turned = useRef(0);
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;
    const from = turned.current;
    const to = part && BEHIND.includes(part) ? 180 : 0;
    const feel = part ? SPOTS[part] : undefined;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let begun: number | null = null;
    const draw = () => {
      const size = [element.width, element.height] as const;
      paint(context, picture({ ...BODY, feel }, 0, turned.current), size);
    };
    const step = (now: number) => {
      begun ??= now;
      const part = calm ? 1 : Math.min(1, (now - begun) / TO_TURN);
      turned.current = from + (to - from) * (1 - (1 - part) ** 3);
      draw();
      if (part < 1) frame = requestAnimationFrame(step);
    };
    const resize = () => {
      const sharp = Math.min(2, window.devicePixelRatio || 1);
      element.width = Math.round(element.clientWidth * sharp);
      element.height = Math.round(element.clientHeight * sharp);
      draw();
    };
    resize();
    const size = new ResizeObserver(resize);
    size.observe(element);
    if (from !== to) frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
    };
  }, [part]);
  return (
    <div aria-hidden="true" className={className}>
      <canvas ref={canvas} className="block size-full" />
    </div>
  );
}
