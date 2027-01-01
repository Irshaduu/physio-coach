import { saveWantsAi, useWantsAi } from '../db';
import type { Language } from '../text';
import { answersOf } from '../text/answers';
import { Button } from '../ui/button';
import { hasAi } from './ask-ai';

/** Whoever has said whether the AI may hear them can say otherwise, as easily as the first time. */
export function AiChoice({ language }: { language: Language }) {
  const wantsAi = useWantsAi();
  const { ai } = answersOf(language);
  if (!hasAi() || wantsAi === undefined) return null;
  return (
    <Button
      look="second"
      onClick={() => void saveWantsAi(!wantsAi)}
      className="mt-3 w-auto! text-base!"
    >
      {wantsAi ? ai.stop : ai.use}
    </Button>
  );
}
