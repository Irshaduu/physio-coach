import { Link } from 'react-router';
import { useText } from '../text';
import { Icon } from './icon';
import { LanguageButton } from './language-button';

/**
 * At the top right of Home on a phone: questions for the coach, and the language. On a computer the bar at
 * the side has both. Where it is tight the questions are only in Me.
 */
export function HeadTools({ className = '' }: { className?: string }) {
  const text = useText();
  return (
    <div className={`-mr-2 flex flex-none items-center desk:hidden ${className}`}>
      <Link
        to="/ask"
        aria-label={text.ask_title}
        className="grid size-12 place-items-center rounded-full text-green short:hidden max-[22.4rem]:hidden"
      >
        <Icon name="ask" />
      </Link>
      <LanguageButton className="px-2 text-green" />
    </div>
  );
}
