import type { ComponentProps, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { Icon, type IconName } from './icon';
import { Words } from './words';

const SHAPE =
  'flex w-full items-center justify-center gap-2.5 text-center wrap-anywhere transition-transform duration-200 ease-out active:scale-[.975] aria-disabled:opacity-50';
const LOOKS = {
  main: 'min-h-15 rounded-full bg-linear-to-b from-go-top to-go px-6 py-2 text-lg font-semibold text-on-go shadow-go',
  second:
    'min-h-13.5 rounded-full bg-raised px-5 py-2 text-lg font-medium outline outline-line -outline-offset-1',
  text: 'min-h-12 rounded-full px-4 py-1 font-medium text-green',
  danger: 'min-h-12 rounded-full px-4 py-1 font-medium text-coral',
};
type Look = { look?: keyof typeof LOOKS };

const named = (children: ReactNode) =>
  typeof children === 'string' ? <Words>{children}</Words> : children;

/** One `main` button per screen. */
export function Button({
  look = 'main',
  className = '',
  children,
  ...props
}: ComponentProps<'button'> & Look) {
  return (
    <button type="button" {...props} className={`${SHAPE} ${LOOKS[look]} ${className}`}>
      {named(children)}
    </button>
  );
}

/** Looks like a button and opens another screen. */
export function ButtonLink({
  look = 'main',
  className = '',
  children,
  ...props
}: LinkProps & Look) {
  return (
    <Link {...props} className={`${SHAPE} ${LOOKS[look]} ${className}`}>
      {named(children)}
    </Link>
  );
}

/** Beside a title or a name. It looks small, and is as easy to press as every other one. */
export function SmallLink({ className = '', children, ...props }: LinkProps) {
  return (
    <Link {...props} className="flex min-h-12 flex-none items-center rounded-full">
      <span
        className={`flex min-h-9 items-center gap-1.5 rounded-full bg-raised px-3.5 text-sm font-medium outline outline-line -outline-offset-1 ${className}`}
      >
        {children}
      </span>
    </Link>
  );
}

type RoundButtonProps = Omit<ComponentProps<'button'>, 'aria-label'> & {
  icon: IconName;
  /** What it does, for screen readers and as a hint under the mouse. */
  name: string;
};

/** Only for what everybody knows by its sign. */
export function RoundButton({ icon, name, className = '', ...props }: RoundButtonProps) {
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      {...props}
      className={`grid size-12 flex-none place-items-center rounded-full bg-raised text-ink outline outline-line -outline-offset-1 transition-transform duration-200 ease-out active:scale-90 aria-disabled:opacity-35 ${className}`}
    >
      <Icon name={icon} />
    </button>
  );
}
