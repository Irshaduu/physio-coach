import { useEffect, useState } from 'react';
import { tryVoice } from '../coach';
import { saveSettings, useSettings } from '../db';
import { useLanguage, useText } from '../text';
import { Button } from '../ui/button';
import { Choice } from '../ui/choice';
import { FIELD } from '../ui/field';
import { Icon } from '../ui/icon';

const SPEEDS = { slow: 0.8, normal: 1, fast: 1.2 };

export function VoiceChoices() {
  const text = useText();
  const { voice, speed } = useSettings();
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
      <Choice
        label={text.speed}
        value={speed}
        options={(['slow', 'normal', 'fast'] as const).map((key) => ({
          value: SPEEDS[key],
          name: text[key],
        }))}
        onChange={(next) => void saveSettings({ speed: next })}
      />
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
