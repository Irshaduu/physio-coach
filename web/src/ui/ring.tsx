import type { ReactNode } from 'react';

type RingProps = {
  /** From 0 to 1. */
  part: number;
  /** Of 100 units across. */
  thick?: number;
  className?: string;
  /** The colour of the full part: a text colour. */
  colour?: string;
  children?: ReactNode;
};

/** How much is done, as a ring. What it says stands in it or beside it. */
export function Ring({
  part,
  thick = 9,
  className = '',
  colour = 'text-green',
  children,
}: RingProps) {
  const radius = 50 - thick / 2;
  const round = 2 * Math.PI * radius;
  const full = Math.max(0, Math.min(1, part)) * round;
  return (
    <span className={`relative grid place-items-center ${className}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 -rotate-90">
        <g fill="none" strokeWidth={thick}>
          <circle cx="50" cy="50" r={radius} className="stroke-track" />
          {full > 0 && (
            <circle
              cx="50"
              cy="50"
              r={radius}
              stroke="currentColor"
              strokeLinecap="round"
              strokeDasharray={`${full} ${round}`}
              className={colour}
            />
          )}
        </g>
      </svg>
      {children}
    </span>
  );
}
