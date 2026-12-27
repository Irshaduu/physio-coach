import { type ReactNode, useLayoutEffect, useRef } from 'react';

type DialogProps = {
  title: string;
  children: ReactNode;
  /** Escape, or the phone's back key. */
  onCancel: () => void;
  /** Uses the width of a phone that is held sideways. */
  wide?: boolean;
};

/** Lies over the screen until it has an answer: at the bottom of a phone, in the middle elsewhere. */
export function Dialog({ title, children, onCancel, wide }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const shown = dialog.current;
    shown?.showModal();
    return () => shown?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className={`surface m-auto mb-[max(1rem,env(safe-area-inset-bottom))] max-h-[calc(100dvh-1.5rem)] w-[min(100%-1.5rem,26rem)] animate-in p-6 text-ink backdrop:bg-black/70 short:p-5 not-roomy:p-4 sm:mb-auto ${wide ? 'sideways:w-[min(100%-1.5rem,42rem)]' : ''}`}
    >
      <div className="grid grid-cols-1 gap-3">
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
