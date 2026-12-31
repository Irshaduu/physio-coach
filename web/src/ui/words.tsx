import { Fragment } from 'react';
import { useLanguage } from '../text';
import { LANGUAGES } from '../text/languages';

const LATIN = /[A-Za-z](?:[\w.,'& -]*\w)?/g;

/**
 * A text of the app. Where a language has letters of its own, the words in Latin letters are English,
 * and say so: a screen reader would spell them, or read them with the wrong voice.
 */
export function Words({ children: text }: { children: string }) {
  const isLatin = LANGUAGES[useLanguage()].name.match(LATIN);
  const english = isLatin ? [] : [...text.matchAll(LATIN)];
  if (!english.length) return text;
  if (english[0]?.[0] === text) return <span lang="en">{text}</span>;
  let end = 0;
  // All in one piece, or its parts would stand apart in a button.
  return (
    <span>
      {english.map(({ 0: words, index }) => {
        const before = text.slice(end, index);
        end = index + words.length;
        return (
          <Fragment key={index}>
            {before}
            <span lang="en">{words}</span>
          </Fragment>
        );
      })}
      {text.slice(end)}
    </span>
  );
}
