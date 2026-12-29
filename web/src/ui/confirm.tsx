import { type MouseEvent, type ReactNode, useEffect, useState } from 'react';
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
  /** Where Escape and the back key only close the question. */
  onCancel?: () => void;
};

/**
 * A question over the screen. Only for what cannot be undone. Shaky hands tap twice or three times,
 * and an answer can lie right under the button that asked, so for a second it takes no tap at all. A
 * key works at once.
 */
export function Confirm(props: ConfirmProps) {
  const { title, children, no, yes, onNo, onYes, onCancel = onNo } = props;
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 1000);
    return () => clearTimeout(timer);
  }, []);
  const meant = (act: () => void) => (event: MouseEvent) => {
    if (ready || !event.detail) act();
  };
  return (
    <Dialog title={title} onCancel={onCancel}>
      {children && <p className="mb-2 text-soft">{children}</p>}
      <Button onClick={meant(onNo)}>{no}</Button>
      <Button look="second" aria-disabled={!ready} onClick={meant(onYes)}>
        {yes}
      </Button>
    </Dialog>
  );
}
