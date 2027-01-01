import type { ReactNode } from 'react';
import type { Language } from '../text';
import { answersOf } from '../text/answers';
import { Icon } from '../ui/icon';
import { Logo } from '../ui/logo';
import { Words } from '../ui/words';

/** Since Safari 26 "Share" is behind three dots. */
const isBehindDots = () => Number(/Version\/(\d+)/.exec(navigator.userAgent)?.[1]) >= 26;

/** How the app gets on the home screen of an iPhone, with the signs that people see there. */
export function AppleSteps({ language, takesPlan }: { language: Language; takesPlan: boolean }) {
  const { apple } = answersOf(language);
  const isBehind = isBehindDots();
  return (
    <div className="grid min-h-0 auto-rows-max grid-cols-1 gap-(--gap) overflow-y-auto">
      <div className="min-h-12 pr-14">
        <h2 className="tall:text-2xl">{apple.title}</h2>
        <p className="text-soft">{takesPlan ? apple.plan : apple.sign_in}</p>
      </div>
      <ol className="grid grid-cols-1 gap-2">
        <Step sign={<Icon name={isBehind ? 'dots' : 'share'} />}>
          {isBehind ? apple.share_behind : apple.share}
        </Step>
        <Step sign={<Icon name="add" />}>{apple.add}</Step>
        <Step sign={<Logo size={26} />}>{apple.done}</Step>
      </ol>
    </div>
  );
}

const Step = ({ sign, children }: { sign: ReactNode; children: string }) => (
  <li className="flex items-center gap-3.5 rounded-field bg-raised p-2 pr-4">
    <span className="grid size-11 flex-none place-items-center rounded-small bg-ground text-green">
      {sign}
    </span>
    <p className="min-w-0 leading-snug font-medium">
      <Words>{children}</Words>
    </p>
  </li>
);
