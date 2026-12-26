import { useEffect, useRef, useState } from 'react';
import type { DraftPhoto } from '../db';
import { useText } from '../text';
import { Button } from '../ui/button';
import { Icon } from '../ui/icon';
import { shrinkPhoto } from '../ui/shrink-photo';

export const blobOf = ({ type, bytes }: NonNullable<DraftPhoto>) => new Blob([bytes], { type });

async function prepare(file: File): Promise<NonNullable<DraftPhoto>> {
  const small = await shrinkPhoto(file);
  return { type: small.type, bytes: await small.arrayBuffer() };
}

/**
 * The photo of the form. `saved`: the address of the workout's own. `kept`: from a form that was
 * left half-filled. `result` waits until a photo that was just taken is ready.
 */
export function usePhoto(
  saved: string | null,
  kept: DraftPhoto,
  onChange: (photo: DraftPhoto) => void,
) {
  const [url, setUrl] = useState(() => {
    if (kept) return URL.createObjectURL(blobOf(kept));
    return kept === null ? null : saved;
  });
  const [state, setState] = useState<'ready' | 'busy' | 'failed'>('ready');
  const work = useRef<Promise<DraftPhoto>>(Promise.resolve(kept));

  useEffect(() => {
    if (url && url !== saved) return () => URL.revokeObjectURL(url);
  }, [url, saved]);

  const pick = async (file: File) => {
    const before = work.current;
    const job = prepare(file);
    work.current = job;
    setState('busy');
    try {
      const small = await job;
      if (work.current !== job) return; // another one was chosen in the meantime
      setUrl(URL.createObjectURL(blobOf(small)));
      setState('ready');
      onChange(small);
    } catch {
      if (work.current !== job) return;
      work.current = before;
      setState('failed');
    }
  };
  const remove = () => {
    work.current = Promise.resolve(null);
    setUrl(null);
    setState('ready');
    onChange(null);
  };
  return { url, state, pick, remove, result: () => work.current };
}

export function PhotoField({ photo }: { photo: ReturnType<typeof usePhoto> }) {
  const text = useText();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-medium">
        {text.photo} <span className="font-normal text-soft">({text.optional})</span>
      </legend>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] items-center gap-3">
        {photo.url ? (
          <>
            <img
              src={photo.url}
              alt={text.photo_mine}
              className="aspect-4/3 w-full rounded-card object-cover"
            />
            <Button look="second" onClick={photo.remove}>
              {text.remove_photo}
            </Button>
          </>
        ) : (
          <>
            <PhotoInput icon="camera" name={text.take_photo} pick={photo.pick} camera />
            <PhotoInput icon="picture" name={text.choose_photo} pick={photo.pick} />
          </>
        )}
      </div>
      <p role="status" className={photo.state === 'failed' ? 'text-coral' : 'text-soft'}>
        {photo.state === 'busy' && text.photo_busy}
        {photo.state === 'failed' && text.photo_failed}
      </p>
    </fieldset>
  );
}

type PhotoInputProps = {
  icon: 'camera' | 'picture';
  name: string;
  pick: (file: File) => void;
  camera?: boolean;
};

/** Two buttons, because newer Android versions hide the camera in the picture chooser. */
function PhotoInput({ icon, name, pick, camera }: PhotoInputProps) {
  return (
    <label className="relative grid min-h-28 cursor-pointer place-content-center justify-items-center gap-2 rounded-card border-[1.5px] border-strong border-dashed p-3 text-center font-medium has-focus-visible:outline-3 has-focus-visible:outline-green">
      <span className="text-green">
        <Icon name={icon} size={28} />
      </span>
      {name}
      <input
        type="file"
        accept="image/*"
        capture={camera ? 'environment' : undefined}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) pick(file);
          event.target.value = ''; // the same photo can be chosen again
        }}
      />
    </label>
  );
}
