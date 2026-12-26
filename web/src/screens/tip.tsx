import { Living } from '../figure/living';
import { PORTRAIT } from '../figure/scenes/cheer';
import { useText } from '../text';
import { today } from '../text/dates';

/** One good piece of advice, another one every day. */
export function Tip() {
  const { tips, tip_title } = useText();
  const day = Math.floor(Date.parse(today()) / 86_400_000);
  return (
    <section className="surface flex items-center gap-4 p-4 desk:p-5">
      <span className="stage size-18 flex-none overflow-hidden rounded-full">
        <Living scene={PORTRAIT} act="rest" className="h-full w-[133%] -translate-x-[12.4%]" />
      </span>
      <div className="min-w-0">
        <h2 className="text-sm font-medium text-green">{tip_title}</h2>
        <p className="leading-snug text-pretty">{tips[day % tips.length]}</p>
      </div>
    </section>
  );
}
