import { useState } from 'react';
import { useLocation } from 'react-router';
import { useLanguage, useText } from '../text';
import { RoundButton } from '../ui/button';
import { useDialog } from '../ui/dialog';
import { Jessie, JessieFace } from '../ui/jessie-picture';
import { Words } from '../ui/words';
import type { Said } from './ask-ai';
import { fetchHelp, WhenThere } from './when-there';

/**
 * "Jessie here": she waves at the end of the bar. A tap opens a small card over the page, in which she
 * helps. In a running session there is no bar, so nothing is in the way there.
 */
export function JessieButton({ className }: { className: string }) {
  const text = useText();
  const language = useLanguage();
  const { key } = useLocation();
  /** On another page the card is gone, and on the way back it is there again. */
  const [on, setOn] = useState<string>();
  /** The talk stays as long as the app is open, until somebody goes back to her greeting. */
  const [talk, setTalk] = useState<Said[]>([]);
  const isOpen = on === key;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onPointerEnter={() => void fetchHelp(language)} // so that the card is not empty for a moment
        onClick={() => setOn(key)}
        className={`flex flex-none items-center transition-transform duration-200 ease-out active:scale-90 ${className}`}
      >
        <JessieFace />
        <span className="max-[21.5rem]:sr-only">
          <Words>{text.jessie_here}</Words>
        </span>
      </button>
      {isOpen && <JessieCard talk={talk} onTalk={setTalk} onClose={() => setOn(undefined)} />}
    </>
  );
}

type JessieCardProps = {
  talk: Said[];
  onTalk: (change: (talk: Said[]) => Said[]) => void;
  onClose: () => void;
};

function JessieCard({ talk, onTalk, onClose }: JessieCardProps) {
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
      <Jessie className="relative h-36 flex-none self-center max-[22rem]:h-24 tall:h-44 not-tall:group-has-data-reply:h-24 short:h-20 short:group-has-data-reply:hidden tiny:hidden group-data-typing:hidden" />
      <div className="surface relative flex min-h-0 flex-col gap-(--gap) p-(--pad) [--gap:14px] [--pad:20px] max-[22rem]:[--pad:16px]">
        <WhenThere>
          {({ Talk }, language) => <Talk language={language} talk={talk} onTalk={onTalk} />}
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
