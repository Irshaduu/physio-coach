import { undoDelete, useUndo } from '../db';
import { useText } from '../text';
import { Message } from './message';

/** For the six seconds in which a deleted workout can come back. */
export function UndoMessage() {
  const text = useText();
  const gone = useUndo();
  return (
    <div role="status">
      {gone && (
        <Message action={text.undo} onAction={() => void undoDelete(gone.id)}>
          {text.deleted(gone.name)}
        </Message>
      )}
    </div>
  );
}
