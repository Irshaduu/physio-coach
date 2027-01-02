import { Component, type ReactNode } from 'react';
import { type Language, wordsOf } from '../text/texts';
import { Button } from './button';

/** When a screen breaks because of a mistake in the app, there is a way on, and no empty page. */
export class Mishap extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  override render() {
    if (!this.state.broken) return this.props.children;
    return <Broken more="broken_more" button="to_home" />;
  }
}

type BrokenProps = { more: 'broken_more' | 'save_failed'; button: 'to_home' | 'try_again' };

/** Instead of the whole app. */
export function Broken({ more, button }: BrokenProps) {
  // Not useText: the mistake may be in what it reads.
  const text = wordsOf(document.documentElement.lang as Language).screens;
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-xl content-center gap-4 p-5 text-center">
      <h1>{text.broken}</h1>
      <p className="mb-2 text-soft">{text[more]}</p>
      <Button onClick={beginAgain}>
        {/* Not only the words: for those the button would ask for the language, see above. */}
        <span>{text[button]}</span>
      </Button>
    </main>
  );
}

function beginAgain() {
  // The review page keeps its own address. Everywhere else the broken screen would come back.
  if (import.meta.env.MODE !== 'review') window.history.replaceState(null, '', '/');
  window.location.reload();
}
