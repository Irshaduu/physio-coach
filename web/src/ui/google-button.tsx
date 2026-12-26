import { useEffect, useRef } from 'react';
import { useLanguage } from '../text';

const SCRIPT = 'https://accounts.google.com/gsi/client';

export const HAS_GOOGLE = !!__GOOGLE_CLIENT_ID__;

/** The two functions of Google's script that are used here. */
type Google = {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        callback: (answer: { credential: string }) => void;
      }): void;
      renderButton(place: HTMLElement, options: Record<string, string | number>): void;
    };
  };
};
declare global {
  interface Window {
    google?: Google;
  }
}

let loading: Promise<void> | null = null;

/** Once, and only when a screen with the button is open. */
function loadGoogle(): Promise<void> {
  loading ??= new Promise<void>((done, fail) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.onload = () => done();
    script.onerror = () => {
      script.remove();
      loading = null; // next time it is tried again
      fail(new Error('Google could not be reached'));
    };
    document.head.append(script);
  });
  return loading;
}

type GoogleButtonProps = {
  onCredential: (credential: string) => void;
  /** Without internet: the password is the way then. */
  onMissing: () => void;
};

/** Google's own "Continue with Google". Google does not allow a button of our own. */
export function GoogleButton({ onCredential, onMissing }: GoogleButtonProps) {
  const language = useLanguage();
  const place = useRef<HTMLDivElement>(null);
  const answers = useRef({ onCredential, onMissing });
  useEffect(() => {
    answers.current = { onCredential, onMissing };
  });

  useEffect(() => {
    let gone = false;
    loadGoogle().then(
      () => {
        if (gone || !place.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: __GOOGLE_CLIENT_ID__,
          callback: ({ credential }) => answers.current.onCredential(credential),
        });
        window.google.accounts.id.renderButton(place.current, {
          text: 'continue_with',
          size: 'large',
          shape: 'pill',
          width: Math.min(400, place.current.offsetWidth),
          locale: language,
        });
      },
      () => !gone && answers.current.onMissing(),
    );
    return () => {
      gone = true;
    };
  }, [language]);

  // Light, or the browser puts a white box behind Google's button.
  return <div ref={place} className="flex min-h-12 justify-center [color-scheme:light]" />;
}
