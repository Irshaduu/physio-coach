import { useLocation } from 'react-router';
import { stop } from '../coach';
import { useText } from '../text';
import { Confirm } from '../ui/confirm';
import { useLeave } from '../ui/use-leave';
import type { Finish } from './finished';
import { useGoHome } from './go-home';

type StopQuestionProps = {
  finish: Finish;
  onContinue: () => void;
  /** Without an answer: the session waits. */
  onClose: () => void;
  /** It has ended, and the result comes. */
  onEnd?: () => void;
};

/** The session waits while this is open. */
export function StopQuestion({ finish, onContinue, onClose, onEnd }: StopQuestionProps) {
  const text = useText();
  const leave = useLeave();
  const goHome = useGoHome();
  const { pathname } = useLocation();
  return (
    <Confirm
      title={text.stop_title}
      no={text.continue}
      yes={finish.done ? text.end_and_save : text.stop}
      onNo={onContinue}
      onCancel={onClose}
      onYes={() => {
        stop();
        if (!finish.done) return goHome();
        onEnd?.();
        leave('/done', { replace: pathname === '/go', state: finish });
      }}
    >
      {finish.done ? text.stop_more : text.finished_nothing}
    </Confirm>
  );
}
