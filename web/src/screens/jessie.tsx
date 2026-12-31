import { useState } from 'react';
import { useLocation } from 'react-router';
import { staticAddress } from '../db';
import { Living } from '../figure/living';
import { HELLO } from '../figure/scenes/cheer';
import { useLanguage, useText } from '../text';
import { RoundButton } from '../ui/button';
import { useDialog } from '../ui/dialog';
import type { Reply } from './answers';
import { fetchHelp, WhenThere } from './when-there';

/**
 * "Jessie here": she waves at the end of the bar. A tap opens a small card over the page, in which she
 * helps. In a running session there is no bar, so nothing is in the way there.
 */
export function JessieButton({ className }: { className: string }) {
  const text = useText();
  const language = useLanguage();
  const { key } = useLocation();
  /** On another page the card is gone, and on the way back it is there again, with the same answer. */
  const [card, setCard] = useState<{ on: string; reply: Reply | null }>();
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onPointerEnter={() => void fetchHelp(language)} // so that the card is not empty for a moment
        onClick={() => setCard({ on: key, reply: null })}
        className={`flex flex-none items-center transition-transform duration-200 ease-out active:scale-90 ${className}`}
      >
        {/* Her hand and her hair look out of the frame, and out of the bar: there they take no tap. */}
        <span className="pointer-events-none relative block aspect-[11/13] w-(--face) flex-none p-0.5 pt-0">
          <span className="stage absolute inset-x-0 bottom-0 aspect-square rounded-full border-2 border-go" />
          <img
            src={staticAddress('/library/jessie.svg') ?? ''}
            alt=""
            draggable={false}
            className="relative size-full rounded-b-full object-cover"
          />
        </span>
        <span className="max-[21.5rem]:sr-only">{text.jessie_here}</span>
      </button>
      {card?.on === key && (
        <JessieCard
          reply={card.reply}
          onReply={(reply) => setCard({ on: key, reply })}
          onClose={() => setCard(undefined)}
        />
      )}
    </>
  );
}

type JessieCardProps = {
  reply: Reply | null;
  onReply: (reply: Reply | null) => void;
  onClose: () => void;
};

function JessieCard({ reply, onReply, onClose }: JessieCardProps) {
  const text = useText();
  const dialog = useDialog();
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: a tap beside the card; for a keyboard there is Escape
    <dialog
      ref={dialog}
      aria-label={text.jessie_here}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="jessie group"
    >
      {/* She comes up from behind her card. */}
      <Living
        scene={HELLO}
        act="show"
        className="pointer-events-none ml-2 aspect-4/3 h-28 flex-none animate-rise not-tall:group-has-data-reply:h-20 short:h-20 short:group-has-data-reply:hidden tiny:hidden group-data-typing:hidden"
      />
      <div className="surface relative flex min-h-0 flex-col gap-(--gap) p-(--pad) [--gap:14px] [--pad:20px] max-[22rem]:[--pad:16px]">
        <WhenThere>
          {({ Talk }, language) => <Talk language={language} reply={reply} onReply={onReply} />}
        </WhenThere>
        <RoundButton
          icon="shut"
          name={text.shut}
          onClick={onClose}
          className="absolute top-(--pad) right-(--pad)"
        />
      </div>
    </dialog>
  );
}
