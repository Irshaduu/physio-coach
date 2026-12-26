import { type ReactNode, useLayoutEffect, useRef } from 'react';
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

/** A question over the screen. Only for what cannot be undone. */
export function Confirm({ title, children, no, yes, onNo, onYes }: ConfirmProps) {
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
        onNo();
      }}
      className="m-auto w-[min(100%-2.5rem,24rem)] rounded-card border border-line bg-card p-5 text-ink backdrop:bg-ground/80"
    >
      <div className="grid grid-cols-1 gap-3">
        <h2 className="text-xl font-bold">{title}</h2>
        {children && <p className="text-soft">{children}</p>}
        <Button onClick={onNo}>{no}</Button>
        <Button look="second" onClick={onYes}>
          {yes}
        </Button>
      </div>
    </dialog>
  );
}
