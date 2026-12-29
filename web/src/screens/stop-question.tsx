import { useLocation, useNavigate } from 'react-router';
import { stop } from '../coach';
import { useText } from '../text';
import { Confirm } from '../ui/confirm';
import type { Finish } from './finished';
import { useGoHome } from './go-home';

type StopQuestionProps = {
  finish: Finish;
  onContinue: () => void;
  /** Without an answer: the session waits. */
  onClose: () => void;
};

/** The session waits while this is open. */
export function StopQuestion({ finish, onContinue, onClose }: StopQuestionProps) {
  const text = useText();
  const navigate = useNavigate();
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
        if (finish.done) navigate('/done', { replace: pathname === '/go', state: finish });
        else goHome();
      }}
    >
      {finish.done ? text.stop_more : text.finished_nothing}
    </Confirm>
  );
}
