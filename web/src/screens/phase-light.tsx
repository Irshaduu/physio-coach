export type Light = 'green' | 'sky' | 'amber' | 'violet' | null;

const LIGHTS = ['green', 'sky', 'amber', 'violet'] as const;

/** The whole screen glows in the colour of what is to be done. */
export function PhaseLight({ light }: { light: Light }) {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-1">
      {LIGHTS.map((colour) => (
        <div
          key={colour}
          style={{
            backgroundImage: `radial-gradient(ellipse 90% 62% at 50% 40%, color-mix(in srgb, var(--color-${colour}) 26%, transparent), transparent 78%)`,
          }}
          className={`absolute inset-0 transition-opacity duration-700 ${colour === light ? '' : 'opacity-0'}`}
        />
      ))}
    </div>
  );
}
