import type { ReactNode } from 'react';
import { useText } from '../text';
import { RoundButton } from './button';
import { useDialog } from './dialog';
import { Jessie } from './jessie-picture';

type JessieCardProps = { name: string; onClose: () => void; children: ReactNode };

/** A small card over the page, with Jessie behind it. A tap beside it shuts it, too. */
export function JessieCard({ name, onClose, children }: JessieCardProps) {
  const text = useText();
  const dialog = useDialog();
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: a tap beside the card; for a keyboard there is Escape
    <dialog
      ref={dialog}
      aria-label={name}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="jessie group"
    >
      {/* She comes up from behind her card. */}
      <Jessie className="relative h-36 flex-none self-center max-[22rem]:h-24 tall:h-44 not-tall:group-has-data-reply:h-24 short:h-20 short:group-has-data-reply:hidden tiny:hidden group-data-typing:hidden" />
      <div className="surface relative flex min-h-0 flex-col gap-(--gap) p-(--pad) [--gap:14px] [--pad:20px] max-[22rem]:[--pad:16px]">
        {children}
        <RoundButton
          icon="shut"
          name={text.shut}
          onClick={onClose}
          className="absolute top-(--pad) right-(--pad)"
        />
      </div>
    </dialog>
  );
}
