import {
  type ReactNode,
  useCallback,
  useDeferredValue,
  useEffect,
  useReducer,
  useState,
} from 'react';
import { useNavigationType } from 'react-router';
import { Living } from '../figure/living';
import { PORTRAIT } from '../figure/scenes/cheer';
import { type Language, useLanguage, useText } from '../text';
import { fetchAnswers, hasAnswers } from '../text/answers';
import { Button } from '../ui/button';
import { Screen } from '../ui/screen';
import { SearchField } from '../ui/search-field';

let lastTyped = ''; // still there on the way back from an exercise

/**
 * Questions for the coach. She answers at once and by herself, with what stands in text/<language>/ask.ts
 * and with the exercises: nothing that somebody types leaves the phone.
 */
export function AskScreen() {
  const text = useText();
  const [typed, setTyped] = useState(useNavigationType() === 'POP' ? lastTyped : '');
  useEffect(() => {
    lastTyped = typed;
  }, [typed]);
  const words = useDeferredValue(typed.trim());
  return (
    <Screen
      back
      wide
      title={text.ask_title}
      side={<Portrait className="size-14 rounded-full desk:hidden" />}
    >
      <div className="grid grid-cols-1 gap-6 desk:grid-cols-[21rem_minmax(0,1fr)] desk:items-start desk:gap-8">
        <div className="grid min-w-0 grid-cols-1 gap-2 desk:sticky desk:top-10">
          <SearchField
            name={text.ask_question}
            example={text.ask_example}
            typed={typed}
            onType={setTyped}
          />
          <p className="px-4 text-sm leading-snug text-soft">{text.ask_private}</p>
          <Portrait className="surface mt-3 aspect-4/3 pocket:hidden" />
        </div>
        <WhenThere>
          {({ Questions, Reply }, language) =>
            words ? <Reply words={words} language={language} /> : <Questions language={language} />
          }
        </WhenThere>
      </div>
    </Screen>
  );
}

type Shown = typeof import('./reply');
let shown: Shown | undefined;

/** False: something did not come. */
async function fetchAll(language: Language): Promise<boolean> {
  const [part, isThere] = await Promise.all([
    import('./reply').catch(() => undefined),
    fetchAnswers(language),
  ]);
  shown ??= part;
  return !!shown && isThere;
}

type WhenThereProps = { children: (shown: Shown, language: Language) => ReactNode };

/** The answers, and what shows them, are files of their own, because most people never ask. */
function WhenThere({ children }: WhenThereProps) {
  const text = useText();
  const language = useLanguage();
  const [failed, setFailed] = useState<Language | null>(null);
  const [, draw] = useReducer((count: number) => count + 1, 0);
  const fetch = useCallback(async () => {
    setFailed(null);
    if (!(await fetchAll(language))) setFailed(language);
    draw(); // nothing else tells the page that they are there
  }, [language]);
  useEffect(() => void fetch(), [fetch]);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-7">
      {shown && hasAnswers(language) ? (
        children(shown, language)
      ) : failed === language ? (
        <div role="alert" className="grid grid-cols-1 gap-4 desk:max-w-md">
          <p className="text-coral">{text.error_no_internet}</p>
          <Button look="second" onClick={fetch}>
            {text.try_again}
          </Button>
        </div>
      ) : (
        // Only when it takes long: usually nobody sees it.
        <p className="animate-in text-soft [animation-delay:0.6s]">{text.please_wait}</p>
      )}
    </div>
  );
}

function Portrait({ className }: { className: string }) {
  return (
    <div className={`stage flex-none overflow-hidden ${className}`}>
      <Living scene={PORTRAIT} act="rest" className="size-full" />
    </div>
  );
}
