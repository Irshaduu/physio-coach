import { useNotSaved } from '../db';
import { useText } from '../text';

/**
 * Whatever did not fit on the phone, on whatever screen. Above all of them, except for a session: that
 * fills the screen exactly, so it has a place of its own for this and its buttons stay in sight.
 */
export function NotSaved({ className }: { className: string }) {
  const text = useText();
  if (!useNotSaved()) return null;
  return (
    <p role="alert" className={`bg-coral px-4 py-2 text-center text-ground ${className}`}>
      {text.save_failed}
    </p>
  );
}
