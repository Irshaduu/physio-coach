import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';
import { useText } from '../text';
import { Icon } from './icon';
import { useLeave } from './use-leave';
import { Words } from './words';

type ScreenProps = {
  title: ReactNode;
  children?: ReactNode;
  /** The main button. It stays in sight while the rest scrolls. */
  foot?: ReactNode;
  /** Nothing is in the foot now. */
  clear?: boolean;
  back?: boolean;
  /** Above the title. */
  top?: ReactNode;
  /** Beside the title. */
  side?: ReactNode;
  /** Lies above the tabs. */
  tabbed?: boolean;
  /** Uses a computer's width. */
  wide?: boolean;
};

export function Screen(props: ScreenProps) {
  const { title, children, foot, clear, back, top, side, tabbed, wide } = props;
  const isFirst = useLocation().key === 'default'; // the app has just been opened: no time to lose
  return (
    <main
      className={`mx-auto flex w-full flex-1 flex-col ${wide ? 'max-w-xl desk:max-w-6xl' : 'max-w-xl'} ${tabbed ? '' : 'min-h-dvh'}`}
    >
      <div
        className={`flex flex-1 flex-col gap-4 px-5 pb-6 desk:px-10 desk:pt-10 desk:pb-12 ${isFirst ? '' : 'animate-in'} ${back ? 'pt-3' : 'pt-[max(1.25rem,env(safe-area-inset-top))]'}`}
      >
        {back && <Back />}
        {top}
        {/* On the smallest phones a long button goes below the title. */}
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <Title>{title}</Title>
          {side}
        </header>
        {children}
      </div>
      {foot && (
        <Foot tabbed={tabbed} clear={clear}>
          {foot}
        </Foot>
      )}
    </main>
  );
}

/**
 * Stays at the bottom while the rest scrolls below it and fades away. Where it is low, only as long as
 * there is a message with Undo in it.
 */
function Foot(props: { tabbed?: boolean; clear?: boolean; children: ReactNode }) {
  const { tabbed, clear, children } = props;
  return (
    <div
      className={`pointer-events-none z-10 mx-auto grid w-full max-w-xl grid-cols-1 gap-2 px-5 *:pointer-events-auto roomy:sticky has-[[role=status]>*]:sticky desk:max-w-6xl desk:px-10 ${clear ? '' : 'bg-linear-to-t from-ground from-65% to-transparent pt-8 desk:bg-none'} ${tabbed ? 'bottom-(--tabs) pb-3 desk:pb-8' : 'bottom-0 pb-[max(1rem,env(safe-area-inset-bottom))] desk:pb-8'}`}
    >
      {children}
    </div>
  );
}

/**
 * The main button as the last part of the page itself: on a computer it then stands in its column,
 * on a phone it stays in sight as in `Foot`.
 */
export function InnerFoot({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none z-10 -mx-5 mt-auto grid grid-cols-1 gap-2 bg-linear-to-t from-ground from-65% to-transparent px-5 pt-8 pb-[max(1rem,env(safe-area-inset-bottom))] *:pointer-events-auto roomy:sticky roomy:bottom-0 has-[[role=status]>*]:sticky has-[[role=status]>*]:bottom-0 desk:tall:bg-none desk:mx-0 desk:-mt-6 desk:px-0 desk:pt-6 desk:pb-8">
      {children}
    </div>
  );
}

/** How far down each step of the history was, for the way back to it. */
const places = new Map<string, number>();

/** A new screen starts at its top. Going back leads to where somebody was, also in a long list. */
function usePlace(): void {
  const { key } = useLocation();
  const isBack = useNavigationType() === 'POP';
  // biome-ignore lint/correctness/useExhaustiveDependencies: how we came here belongs to the key
  useLayoutEffect(() => {
    const page = document.documentElement;
    page.scrollTop = isBack ? (places.get(key) ?? 0) : 0;
    return () => {
      places.set(key, page.scrollTop);
    };
  }, [key]);
}

/**
 * Every screen has one. It takes the focus at first, so that screen readers say where we are, and
 * whenever a button is gone that had it: from nowhere they would begin at the top of the page.
 */
export function Title({ children, className = '' }: { children: ReactNode; className?: string }) {
  const title = useRef<HTMLHeadingElement>(null);
  usePlace(); // before the plan looks for a new exercise
  useLayoutEffect(() => title.current?.focus({ preventScroll: true }), []);
  const last = useRef<EventTarget | null>(null); // what had the focus: an iPhone gives it to no button
  useEffect(() => {
    const keep = ({ target }: FocusEvent) => {
      last.current = target;
    };
    document.addEventListener('focusin', keep);
    return () => document.removeEventListener('focusin', keep);
  }, []);
  useLayoutEffect(() => {
    const button = last.current;
    if (!(button instanceof HTMLElement) || !button.matches('a, button')) return;
    if (!button.getClientRects().length) title.current?.focus({ preventScroll: true });
  });
  return (
    <h1 ref={title} tabIndex={-1} className={`min-w-0 outline-none wrap-anywhere ${className}`}>
      {typeof children === 'string' ? <Words>{children}</Words> : children}
    </h1>
  );
}

/** Goes to the screen before, or to Home if this one was opened by its address. */
export function useBack(): () => void {
  const leave = useLeave();
  const { key } = useLocation();
  return () => {
    // Nobody is led back to Google after Cancel there: the router counts the pages since the app was loaded.
    const isFirst = key === 'default' || window.history.state?.idx === 0;
    if (isFirst) leave('/', { replace: true });
    else leave(-1);
  };
}

export function Back({ className = '' }: { className?: string }) {
  const text = useText();
  return (
    <button
      type="button"
      onClick={useBack()}
      className={`-ml-2 flex min-h-12 items-center gap-1.5 self-start rounded-full pr-4 pl-2 font-medium text-green ${className}`}
    >
      <Icon name="back" size={20} />
      <Words>{text.back}</Words>
    </button>
  );
}
