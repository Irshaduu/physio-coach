import { BodyFigure } from '../figure/body-figure';
import { BODY_PARTS } from '../library';
import { nameOf, useLanguage, useText } from '../text';

/** Which names stand on which side of the coach, from the top. */
const SIDES = {
  left: ['neck', 'upper-back', 'elbow', 'lower-back', 'knee'],
  right: ['shoulder', 'hand', 'hip', 'foot', 'balance'],
};

type BodyMapProps = { chosen: string | null; onChoose: (part: string | null) => void };

/** Choosing by pointing: nobody has to know the word for a part of the body. */
export function BodyMap({ chosen, onChoose }: BodyMapProps) {
  const text = useText();
  return (
    <section className="surface stage overflow-hidden">
      <div className="px-5 pt-5 desk:px-6 desk:pt-6">
        <h2>{text.where}</h2>
        <p className="text-soft">{text.where_more}</p>
      </div>
      {/* The names have the room of their longest word. Only with very large text it has to break. */}
      <div className="relative grid grid-cols-[minmax(min-content,1fr)_minmax(0,0.86fr)_minmax(min-content,1fr)] p-2.5 max-[16rem]:grid-cols-[minmax(0,1fr)_minmax(0,0.4fr)_minmax(0,1fr)]">
        <BodyFigure
          part={chosen}
          onPoint={(part) => onChoose(part === chosen ? null : part)}
          className="absolute inset-x-0 inset-y-2 h-[calc(100%-1rem)] w-full"
        />
        <Names parts={SIDES.left} chosen={chosen} onChoose={onChoose} />
        <span />
        <Names parts={SIDES.right} chosen={chosen} onChoose={onChoose} />
      </div>
    </section>
  );
}

function Names({ parts, chosen, onChoose }: BodyMapProps & { parts: string[] }) {
  const language = useLanguage();
  return (
    <ul className="z-10 grid gap-2.5 py-1 max-[16rem]:grid-cols-1">
      {parts.map((id) => {
        const part = BODY_PARTS.find((each) => each.id === id);
        if (!part) return null;
        const on = chosen === id;
        return (
          <li key={id} className="grid max-[16rem]:grid-cols-1">
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onChoose(on ? null : id)}
              className="min-h-14 rounded-field bg-ground/55 px-1.5 py-1.5 max-[24rem]:px-0.5 text-sm leading-tight font-medium outline outline-line backdrop-blur-xs transition-transform duration-200 ease-out hover:bg-ground/75 active:scale-95 aria-pressed:bg-go aria-pressed:text-on-go"
            >
              {nameOf(part, language)}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
