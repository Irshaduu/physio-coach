import { type ReactNode, useEffect, useState } from 'react';
import { Button } from './button';
import { Dialog } from './dialog';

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
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 1000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Dialog title={title} onCancel={onNo}>
      {children && <p className="mb-2 text-soft">{children}</p>}
      <Button onClick={onNo}>{no}</Button>
      <Button
        look="second"
        aria-disabled={!ready}
        onClick={({ detail }) => (ready || !detail) && onYes()}
      >
        {yes}
      </Button>
    </Dialog>
  );
}
