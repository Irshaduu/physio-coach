import { useEffect, useRef, useState } from 'react';
import { useText } from '../text';
import { Button } from '../ui/button';
import { Icon } from '../ui/icon';
import { shrinkPhoto } from '../ui/shrink-photo';

/** undefined: as it was. null: remove it. */
type NewPhoto = Blob | null | undefined;

/** The photo of the form. `result` waits until a photo that was just taken is ready. */
export function usePhoto(saved: string | null) {
  const [url, setUrl] = useState(saved);
  const [state, setState] = useState<'ready' | 'busy' | 'failed'>('ready');
  const work = useRef<Promise<NewPhoto>>(Promise.resolve(undefined));

  useEffect(() => {
    if (url && url !== saved) return () => URL.revokeObjectURL(url);
  }, [url, saved]);

  const pick = async (file: File) => {
    const before = work.current;
    const job = shrinkPhoto(file);
    work.current = job;
    setState('busy');
    try {
      const small = await job;
      if (work.current !== job) return; // another one was chosen in the meantime
      setUrl(URL.createObjectURL(small));
      setState('ready');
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
  };
  return { url, state, pick, remove, result: () => work.current };
}

export function PhotoField({ photo }: { photo: ReturnType<typeof usePhoto> }) {
  const text = useText();
  return (
    <fieldset aria-label={`${text.photo}, ${text.optional}`}>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] items-center gap-2.5">
        {photo.url ? (
          <>
            <img
              src={photo.url}
              alt={text.photo_mine}
              className="h-24 w-full rounded-card object-cover"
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
      <p role="status" className={photo.state === 'failed' ? 'text-red' : 'text-soft'}>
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
    <label className="relative grid min-h-23 cursor-pointer place-content-center justify-items-center gap-1.5 rounded-card border-[1.5px] border-dash border-dashed p-2 text-center font-semibold has-focus-visible:outline-3 has-focus-visible:outline-green">
      <Icon name={icon} size={24} />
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
