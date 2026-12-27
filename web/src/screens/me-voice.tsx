import { useEffect, useState } from 'react';
import { tryVoice } from '../coach';
import { saveSettings, useSettings } from '../db';
import { useLanguage, useText } from '../text';
import { Button } from '../ui/button';
import { FIELD } from '../ui/field';
import { Icon } from '../ui/icon';
import { SpeedChoice } from './choices';

export function VoiceChoices() {
  const text = useText();
  const { voice } = useSettings();
  const voices = useVoices();
  return (
    <>
      {voices.length > 1 && (
        <div>
          <label htmlFor="voice" className="mb-2 block font-medium">
            {text.voice}
          </label>
          <select
            id="voice"
            className={`${FIELD} min-h-13.5`}
            value={voice ?? ''}
            onChange={(event) => void saveSettings({ voice: event.target.value || null })}
          >
            <option value="">{text.voice_best}</option>
            {voices.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
      )}
      <SpeedChoice />
      <Button look="second" onClick={tryVoice}>
        <span className="text-green">
          <Icon name="play" size={20} />
        </span>
        {text.hear_voice}
      </Button>
    </>
  );
}

/** The phone's English voices, by name. In Malayalam the app brings its own voice. */
function useVoices(): string[] {
  const language = useLanguage();
  const [names, setNames] = useState<string[]>([]);
  useEffect(() => {
    const speech = window.speechSynthesis;
    if (!speech) return;
    const read = () => {
      const english = speech.getVoices().filter((voice) => /^en\b/i.test(voice.lang));
      setNames([...new Set(english.map((voice) => voice.name))]);
    };
    read();
    speech.addEventListener('voiceschanged', read); // phones find their voices a little later
    return () => speech.removeEventListener('voiceschanged', read);
  }, []);
  return language === 'en' ? names : [];
}
