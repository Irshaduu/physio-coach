import { useText } from '../text';
import { Confirm } from '../ui/confirm';

type DeleteQuestionProps = { name: string; onNo: () => void; onYes: () => void };

/** Before somebody's own exercise goes: what they typed and their photo exist only once. */
export function DeleteQuestion({ name, onNo, onYes }: DeleteQuestionProps) {
  const text = useText();
  return (
    <Confirm
      title={text.delete_title(name)}
      no={text.keep}
      yes={text.yes_delete}
      onNo={onNo}
      onYes={onYes}
    >
      {text.delete_more}
    </Confirm>
  );
}
