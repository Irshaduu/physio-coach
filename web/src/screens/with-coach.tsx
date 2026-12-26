import type { ReactNode } from 'react';
import { Living } from '../figure/living';
import { CHEER } from '../figure/scenes/cheer';

/** On a computer a short form alone would look lost, so the coach stands beside it. */
export function WithCoach({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 desk:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] desk:items-center desk:gap-14">
      <div className="grid grid-cols-1 gap-4">{children}</div>
      <GladCoach className="pocket:hidden" />
    </div>
  );
}

export function GladCoach({ className = '' }: { className?: string }) {
  return (
    <div className={`surface stage aspect-4/3 overflow-hidden ${className}`}>
      <Living scene={CHEER} act="show" className="size-full" />
    </div>
  );
}
