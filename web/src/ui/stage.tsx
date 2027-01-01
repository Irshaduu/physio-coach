import type { ReactNode } from 'react';
import { staticAddress } from '../db';
import { BODY_PARTS, partPath } from '../library';
import { firstLetter } from './first-letter';

type PictureProps = {
  name: string;
  /** The address of the picture, or null. */
  photo: string | null;
  /** Drawn by us, without a ground of its own. */
  drawn: boolean;
  /** The part of the body, for an own exercise. */
  part?: string | null;
  className?: string;
  children?: ReactNode;
};

/**
 * An exercise on its stage: our own drawing, somebody's photo, the part of the body, or the first
 * letter of the name. 4 to 3, as the drawings are.
 */
export function Picture(props: PictureProps) {
  const { name, photo, drawn, part, className = '', children } = props;
  const known = BODY_PARTS.some(({ id }) => id === part);
  const source = photo ?? (part && known ? staticAddress(partPath(part)) : null);
  return (
    <span
      className={`stage relative grid aspect-4/3 place-items-center overflow-hidden [container-type:inline-size] ${className}`}
    >
      {source ? (
        <img
          src={source}
          alt=""
          loading="lazy"
          decoding="async"
          className={`size-full ${drawn || !photo ? 'object-contain' : 'object-cover'}`}
        />
      ) : (
        <span aria-hidden="true" className="text-[min(2.125rem,38cqw)] font-semibold text-green">
          {firstLetter(name)}
        </span>
      )}
      {children}
    </span>
  );
}
