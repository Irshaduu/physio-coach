import { useRef } from 'react';
import { useNavigate } from 'react-router';
import { continueSession, type OpenSession } from '../coach';
import { useText } from '../text';
import { Icon } from '../ui/icon';
import { Words } from '../ui/words';
import { howFar } from './session-now';

/** A session waits. As in a music app, one tap leads back to it from every other place. */
export function ContinueBar({ open }: { open: OpenSession }) {
  const text = useText();
  const navigate = useNavigate();
  const isGoing = useRef(false); // shaky hands tap twice
  const item = open.items[open.cue.item];
  if (!item) return null;
  const isOver = open.cue.phase === 'done'; // what was left has been taken out of the plan
  const goOn = () => {
    if (isGoing.current) return;
    isGoing.current = true;
    continueSession().then(
      () => navigate('/go'),
      () => {
        isGoing.current = false; // the phone's tables did not answer: another tap may try again
      },
    );
  };
  return (
    <button
      type="button"
      onClick={goOn}
      className="flex min-h-16 w-full items-center gap-3 rounded-full bg-raised py-1.5 pr-5 pl-2 text-left shadow-card outline-2 outline-go -outline-offset-2 transition-transform duration-200 ease-out active:scale-[.985]"
    >
      <span className="grid size-12 flex-none place-items-center rounded-full bg-linear-to-b from-go-top to-go text-on-go">
        <Icon name={isOver ? 'done' : 'play'} size={24} />
      </span>
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 leading-tight">
        <strong className="font-semibold">
          <Words>{isOver ? text.done : text.continue}</Words>
        </strong>{' '}
        {!isOver && <span className="text-sm text-soft">{howFar(item, open.cue, text)}</span>}{' '}
        <span className={`w-full text-sm text-soft ${item.own ? 'truncate' : ''}`}>
          {isOver ? text.nothing_left : item.name}
        </span>
      </span>
    </button>
  );
}
