import { type ReactNode, useEffect, useState } from 'react';
import {
  chooseLanguage,
  fetchLanguage,
  keepLanguage,
  type Language,
  useLanguage,
  useText,
} from '../text';
import { ALL, LANGUAGES } from '../text/languages';
import { Dialog } from './dialog';
import { Icon } from './icon';

/** `tapped`: this one comes as soon as its words are there. `failed`: they did not come. */
function useChooseLanguage(onDone?: () => void) {
  const language = useLanguage();
  const [tap, setTap] = useState<{ from: Language; to: Language } | null>(null);
  const [failed, setFailed] = useState(false);
  const choose = (to: Language) => {
    setTap({ from: language, to });
    setFailed(false);
    void chooseLanguage(to, (isHere) => {
      setTap(null);
      setFailed(!isHere);
      if (isHere) onDone?.();
    });
  };
  // Another tab has changed the language meanwhile. Then nobody waits for this one any more.
  if (tap && tap.from !== language) setTap(null);
  return { language, choose, tapped: tap?.to, failed };
}

type ButtonProps = { className?: string; children?: ReactNode };
/** It says which language it is now, and opens the list of all. */
export function LanguageButton({ className = '', children }: ButtonProps) {
  const text = useText();
  const language = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const { name } = LANGUAGES[language];
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${text.language}: ${name}`}
        onClick={() => setIsOpen(true)}
        className={`flex min-h-12 items-center gap-2 rounded-full font-medium ${className}`}
      >
        <Icon name="language" size={20} />
        {name}
        {children}
      </button>
      {isOpen && <LanguageList onClose={() => setIsOpen(false)} />}
    </>
  );
}

function LanguageList({ onClose }: { onClose: () => void }) {
  const text = useText();
  const { language, choose, tapped, failed } = useChooseLanguage(onClose);
  useEffect(() => {
    for (const each of ALL) void fetchLanguage(each); // so that the tap answers at once
  }, []);
  const shut = () => {
    if (tapped) keepLanguage();
    onClose();
  };
  return (
    <Dialog title={text.language} onCancel={shut}>
      <ul className="grid grid-cols-1 gap-2">
        {ALL.map((each) => (
          <li key={each}>
            <button
              type="button"
              lang={each}
              aria-pressed={each === (tapped ?? language)}
              onClick={() => choose(each)}
              className="group flex min-h-14 w-full items-center justify-between gap-3 rounded-field bg-raised px-5 text-left text-lg font-medium outline outline-line -outline-offset-1 transition-transform duration-200 ease-out active:scale-[.975] aria-pressed:outline-2 aria-pressed:outline-green aria-pressed:-outline-offset-2"
            >
              {LANGUAGES[each].name}
              <span
                className={`text-green not-group-aria-pressed:hidden ${tapped ? 'animate-think' : ''}`}
              >
                <Icon name="done" />
              </span>
            </button>
          </li>
        ))}
      </ul>
      {failed && (
        <p role="alert" className="text-coral">
          {text.error_no_internet}
        </p>
      )}
      {/* Everybody else sees that the sign comes and goes. Nothing may move: the next tap would miss. */}
      <p role="status" className="sr-only">
        {tapped && text.please_wait}
      </p>
    </Dialog>
  );
}

/**
 * On the first page each of the other languages stands there in its own letters: whoever cannot read this
 * one finds theirs, without knowing what the sign means.
 */
export function LanguageNames() {
  const text = useText();
  const { language, choose, tapped, failed } = useChooseLanguage();
  return (
    <div className="flex flex-wrap justify-end">
      {ALL.filter((each) => each !== language).map((each) => (
        <button
          key={each}
          type="button"
          lang={each}
          aria-busy={each === tapped}
          onClick={() => choose(each)}
          className="min-h-12 rounded-full px-2 font-medium text-green last:-mr-2 aria-busy:opacity-50 max-[24rem]:px-1.5 max-[24rem]:text-sm max-[24rem]:last:-mr-1.5"
        >
          {LANGUAGES[each].name}
        </button>
      ))}
      {failed && (
        <p role="alert" className="w-full text-right text-sm text-coral">
          {text.error_no_internet}
        </p>
      )}
    </div>
  );
}
