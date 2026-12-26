import type { ComponentProps } from 'react';
import { Link, type LinkProps } from 'react-router';

const SHAPE =
  'flex w-full items-center justify-center gap-2.5 text-center wrap-anywhere transition-transform active:scale-[.985] aria-disabled:opacity-50';
const LOOKS = {
  main: 'min-h-15 rounded-card bg-green px-4 py-2 text-lg font-extrabold text-on-green',
  second: 'min-h-13.5 rounded-card border-[1.5px] border-line px-4 py-2 text-lg font-semibold',
  text: 'min-h-12 rounded-field px-2 py-1 font-semibold text-soft underline underline-offset-4',
  danger: 'min-h-12 rounded-field px-2 py-1 font-semibold text-red underline underline-offset-4',
};
type Look = { look?: keyof typeof LOOKS };

/** One `main` button per screen. */
export function Button({
  look = 'main',
  className = '',
  ...props
}: ComponentProps<'button'> & Look) {
  return <button type="button" {...props} className={`${SHAPE} ${LOOKS[look]} ${className}`} />;
}

/** Looks like a button and opens another screen. */
export function ButtonLink({ look = 'main', className = '', ...props }: LinkProps & Look) {
  return <Link {...props} className={`${SHAPE} ${LOOKS[look]} ${className}`} />;
}
