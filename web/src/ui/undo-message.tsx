import { undoDelete, useUndo } from '../db';
import { useText } from '../text';

/** "Deleted" with Undo, for the six seconds in which it is possible. */
export function UndoMessage() {
  const text = useText();
  const gone = useUndo();
  return (
    <div role="status">
      {gone && (
        <div className="flex items-center justify-between gap-3 rounded-field bg-ink py-1 pr-1 pl-4 font-semibold text-ground">
          <span className="line-clamp-2 min-w-0 wrap-anywhere">{text.deleted(gone.name)}</span>
          <button
            type="button"
            onClick={() => void undoDelete(gone.id)}
            className="min-h-12 flex-none rounded-field px-3 font-extrabold text-deep-green underline underline-offset-4"
          >
            {text.undo}
          </button>
        </div>
      )}
    </div>
  );
}
