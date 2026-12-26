import { undoDelete, useUndo } from '../db';
import { useText } from '../text';

/** For the six seconds in which a deleted workout can come back. */
export function UndoMessage() {
  const text = useText();
  const gone = useUndo();
  return (
    <div role="status">
      {gone && (
        <div className="flex animate-in items-center justify-between gap-3 rounded-field bg-ink py-1 pr-1 pl-4 font-medium text-ground shadow-card">
          <span className="line-clamp-2 min-w-0 wrap-anywhere">{text.deleted(gone.name)}</span>
          <button
            type="button"
            onClick={() => void undoDelete(gone.id)}
            className="min-h-12 flex-none rounded-small px-3 font-semibold underline underline-offset-4"
          >
            {text.undo}
          </button>
        </div>
      )}
    </div>
  );
}
