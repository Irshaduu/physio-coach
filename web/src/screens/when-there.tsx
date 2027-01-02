import { type ReactNode, useCallback, useEffect, useReducer, useState } from 'react';
import { type Language, useLanguage, useText } from '../text';
import { fetchAnswers, hasAnswers } from '../text/answers';
import { Button } from '../ui/button';

type Later = typeof import('./later');
let later: Later | undefined;

/** The answers, and what shows them. False: something did not come. */
export async function fetchHelp(language: Language): Promise<boolean> {
  const [part, isThere] = await Promise.all([
    import('./later').catch(() => undefined),
    fetchAnswers(language),
  ]);
  later ??= part;
  return !!later && isThere;
}

type WhenThereProps = { children: (later: Later, language: Language) => ReactNode };

/** Shows what needs the answers as soon as they are there. */
export function WhenThere({ children }: WhenThereProps) {
  const text = useText();
  const language = useLanguage();
  const [failed, setFailed] = useState<Language | null>(null);
  const [, draw] = useReducer((count: number) => count + 1, 0);
  const fetch = useCallback(async () => {
    setFailed(null);
    if (!(await fetchHelp(language))) setFailed(language);
    draw(); // nothing else tells the page that they are there
  }, [language]);
  useEffect(() => void fetch(), [fetch]);
  /**
   * Another tab can change the language. Until the answers are there in the new one, those of before
   * stay, and with them a question that somebody has half typed.
   */
  const [before, setBefore] = useState<Language>();
  const isHere = !!later && hasAnswers(language);
  if (isHere && before !== language) setBefore(language);
  const shown = isHere ? language : before;
  if (later && shown) return children(later, shown);
  if (failed === language) {
    return (
      <div role="alert" className="grid grid-cols-1 gap-4 desk:max-w-md">
        <p className="pr-14 text-coral">{text.error_no_internet}</p>
        <Button look="second" onClick={fetch}>
          {text.try_again}
        </Button>
      </div>
    );
  }
  // Only when it takes long: usually nobody sees it.
  return <p className="animate-in text-soft [animation-delay:0.6s]">{text.please_wait}</p>;
}
