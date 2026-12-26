import type { ReactNode } from 'react';

/** Stands in for a screen that is not built yet. Goes away with the last of them. */
export function Empty({ title }: { title: ReactNode }) {
  return (
    <div className="p-5">
      <h1>{title}</h1>
    </div>
  );
}
