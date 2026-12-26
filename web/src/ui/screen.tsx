import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useText } from '../text';
import { Icon } from './icon';

type ScreenProps = {
  title: ReactNode;
  children?: ReactNode;
  /** The main button. It stays in sight while the rest scrolls. */
  foot?: ReactNode;
  back?: boolean;
  /** Above the title. */
  top?: ReactNode;
  /** Lies above the tabs. */
  tabbed?: boolean;
  /** Uses more of a computer's width. */
  wide?: boolean;
};

export function Screen({ title, children, foot, back, top, tabbed, wide }: ScreenProps) {
  useLayoutEffect(() => {
    document.documentElement.scrollTop = 0;
  }, []);
  return (
    <main
      className={`mx-auto flex w-full flex-1 flex-col ${wide ? 'max-w-4xl' : 'max-w-xl'} ${tabbed ? '' : 'min-h-dvh'}`}
    >
      <div
        className={`flex flex-1 flex-col gap-3.5 px-5 pb-4 ${back || top ? 'pt-3' : 'pt-[max(1.75rem,env(safe-area-inset-top))]'}`}
      >
        {back && <Back />}
        {top}
        <Title>{title}</Title>
        {children}
      </div>
      {foot && (
        <div
          className={`z-10 grid grid-cols-1 gap-2.5 bg-ground px-5 pt-3 roomy:sticky ${tabbed ? 'bottom-(--tabs) pb-3' : 'bottom-0 pb-[max(1rem,env(safe-area-inset-bottom))]'}`}
        >
          {foot}
        </div>
      )}
    </main>
  );
}

/** Takes the focus when a screen opens, so that screen readers say where we are. */
export function Title({ children }: { children: ReactNode }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  return (
    <h1 ref={title} tabIndex={-1} className="outline-none wrap-anywhere">
      {children}
    </h1>
  );
}

/** Goes to the screen before, or to Workouts if this one was opened by its address. */
export function useBack(): () => void {
  const navigate = useNavigate();
  const { key } = useLocation();
  return () => (key === 'default' ? navigate('/', { replace: true }) : navigate(-1));
}

function Back() {
  const text = useText();
  return (
    <button
      type="button"
      onClick={useBack()}
      className="-ml-1.5 flex min-h-12 items-center gap-1.5 self-start pr-4 text-lg font-semibold text-green"
    >
      <Icon name="back" size={20} />
      {text.back}
    </button>
  );
}
