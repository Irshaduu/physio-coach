import { useState } from 'react';
import { useLocation } from 'react-router';
import { useLanguage, useText } from '../text';
import { JessieCard } from '../ui/jessie-card';
import { JessieFace } from '../ui/jessie-picture';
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
      {isOpen && (
        <JessieCard name={text.jessie_here} onClose={() => setOn(undefined)}>
          <WhenThere>
            {({ Talk }, language) => <Talk language={language} talk={talk} onTalk={setTalk} />}
          </WhenThere>
        </JessieCard>
      )}
    </>
  );
}
