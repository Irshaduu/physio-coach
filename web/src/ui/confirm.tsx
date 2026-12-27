import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from './button';

type ConfirmProps = {
  title: string;
  children?: ReactNode;
  /** The safe answer: the main button, also given by Escape or the phone's back key. */
  no: string;
  yes: string;
  onNo: () => void;
  onYes: () => void;
};

/**
 * A question over the screen. Only for what cannot be undone. Shaky hands tap twice, and "yes" can
 * lie right under the button that asked, so for a second it takes no tap. A key works at once.
 */
export function Confirm({ title, children, no, yes, onNo, onYes }: ConfirmProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const shown = dialog.current;
    shown?.showModal();
    return () => shown?.close();
  }, []);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 1000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onNo();
      }}
      className="surface m-auto mb-[max(1rem,env(safe-area-inset-bottom))] w-[min(100%-1.5rem,26rem)] animate-in p-6 text-ink backdrop:bg-black/70 sm:mb-auto"
    >
      <div className="grid grid-cols-1 gap-3">
        <h2>{title}</h2>
        {children && <p className="mb-2 text-soft">{children}</p>}
        <Button onClick={onNo}>{no}</Button>
        <Button
          look="second"
          aria-disabled={!ready}
          onClick={({ detail }) => (ready || !detail) && onYes()}
        >
          {yes}
        </Button>
      </div>
    </dialog>
  );
}
