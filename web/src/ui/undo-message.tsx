import { useLayoutEffect, useRef } from 'react';
import { undoDelete, useUndo } from '../db';
import { useText } from '../text';
import { Words } from './words';

/** For the six seconds in which a deleted workout can come back. */
export function UndoMessage() {
  const gone = useUndo();
  return <div role="status">{gone && <Gone key={gone.id} {...gone} />}</div>;
}

function Gone({ id, name, mine }: { id: string; name: string; mine: boolean }) {
  const text = useText();
  const undo = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const button = undo.current;
    return () => {
      // The button goes away. If it has the focus, the title of the screen takes it.
      if (button !== document.activeElement) return;
      document.querySelector('h1')?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div className="flex animate-in items-center justify-between gap-3 rounded-field bg-ink py-1 pr-1 pl-4 font-medium text-ground shadow-card">
      <span className="line-clamp-2 min-w-0 wrap-anywhere">
        {mine ? text.deleted(name) : text.taken_out(name)}
      </span>
      <button
        ref={undo}
        type="button"
        onClick={() => void undoDelete(id)}
        className="min-h-12 flex-none rounded-small px-3 font-semibold underline underline-offset-4"
      >
        <Words>{text.undo}</Words>
      </button>
    </div>
  );
}
