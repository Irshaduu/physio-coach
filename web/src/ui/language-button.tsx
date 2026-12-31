import { type ReactNode, useEffect, useState } from 'react';
import { saveMe } from '../db';
import { fetchLanguage, type Language, useLanguage, useText } from '../text';
import { ALL, LANGUAGES } from '../text/languages';
import { Dialog } from './dialog';
import { Icon } from './icon';

/** Changes the language as soon as its words are there. `failed`: they did not come. */
export function useChooseLanguage(onDone?: () => void) {
  const [state, setState] = useState<'ready' | 'busy' | 'failed'>('ready');
  const choose = async (language: Language) => {
    setState('busy');
    const isHere = await fetchLanguage(language);
    if (isHere) await saveMe({ language }).catch(() => {}); // a full phone: the app says so on every screen
    setState(isHere ? 'ready' : 'failed');
    if (isHere) onDone?.();
  };
  return { choose, busy: state === 'busy', failed: state === 'failed' };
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
  const language = useLanguage();
  const { choose, busy, failed } = useChooseLanguage(onClose);
  useEffect(() => {
    for (const each of ALL) void fetchLanguage(each); // so that the tap answers at once
  }, []);
  return (
    <Dialog title={text.language} onCancel={onClose}>
      <ul className="grid grid-cols-1 gap-2">
        {ALL.map((each) => (
          <li key={each}>
            <button
              type="button"
              lang={each}
              aria-pressed={each === language}
              aria-disabled={busy}
              onClick={() => void choose(each)}
              className="group flex min-h-14 w-full items-center justify-between gap-3 rounded-field bg-raised px-5 text-left text-lg font-medium outline outline-line -outline-offset-1 transition-transform duration-200 ease-out active:scale-[.975] aria-pressed:outline-2 aria-pressed:outline-green aria-pressed:-outline-offset-2"
            >
              {LANGUAGES[each].name}
              <span className="text-green not-group-aria-pressed:hidden">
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
    </Dialog>
  );
}

/**
 * On the first page each of the other languages stands there in its own letters: whoever cannot read this
 * one finds theirs, without knowing what the sign means.
 */
export function LanguageNames() {
  const text = useText();
  const language = useLanguage();
  const { choose, busy, failed } = useChooseLanguage();
  return (
    <div className="flex flex-wrap justify-end">
      {ALL.filter((each) => each !== language).map((each) => (
        <button
          key={each}
          type="button"
          lang={each}
          aria-disabled={busy}
          onClick={() => void choose(each)}
          className="min-h-12 rounded-full px-2 font-medium text-green last:-mr-2 aria-disabled:opacity-50 max-[24rem]:px-1.5 max-[24rem]:text-sm max-[24rem]:last:-mr-1.5"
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
