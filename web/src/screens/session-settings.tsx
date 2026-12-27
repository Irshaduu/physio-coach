import { tryVoice } from '../coach';
import { useText } from '../text';
import { Button } from '../ui/button';
import { Dialog } from '../ui/dialog';
import { NotSaved } from '../ui/not-saved';
import { LanguageChoice, LookChoice, SpeedChoice } from './choices';

/**
 * What people want to change in the middle of a session: the language, how fast the coach speaks,
 * dark or light. All of it works at once. The session waits, and there is one way back to it.
 */
export function SessionSettings({ onClose }: { onClose: () => void }) {
  const text = useText();
  return (
    <Dialog wide title={text.settings} onCancel={onClose}>
      <NotSaved className="rounded-small leading-tight" />
      <div className="grid grid-cols-1 gap-4 short:gap-3 tiny:gap-2 sideways:grid-cols-2 sideways:gap-x-6">
        <LanguageChoice />
        <SpeedChoice onHear={tryVoice} />
        <LookChoice />
        {/* In sight also where the choices have to scroll, with very large text. */}
        <div className="sticky -bottom-(--pad) -mb-(--pad) self-end bg-linear-to-t from-card from-80% to-transparent pt-3 pb-(--pad) short:pt-1 sideways:pt-0">
          <Button onClick={onClose}>{text.continue}</Button>
        </div>
      </div>
    </Dialog>
  );
}
