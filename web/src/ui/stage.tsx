import type { ReactNode } from 'react';
import { firstLetter } from './first-letter';

type PictureProps = {
  name: string;
  /** The address of the picture, or null. */
  photo: string | null;
  /** Drawn by us, without a ground of its own. */
  drawn: boolean;
  className?: string;
  children?: ReactNode;
};

/**
 * An exercise on its stage: our own drawing, somebody's photo, or the first letter of the name.
 * 4 to 3, as the drawings are.
 */
export function Picture({ name, photo, drawn, className = '', children }: PictureProps) {
  return (
    <span
      className={`stage relative grid aspect-4/3 place-items-center overflow-hidden ${className}`}
    >
      {photo ? (
        <img
          src={photo}
          alt=""
          loading="lazy"
          decoding="async"
          className={`size-full ${drawn ? 'object-contain' : 'object-cover'}`}
        />
      ) : (
        <span aria-hidden="true" className="text-3xl font-semibold text-green">
          {firstLetter(name)}
        </span>
      )}
      {children}
    </span>
  );
}
