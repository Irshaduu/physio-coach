/**
 * Stands in for the coach that is painted: jsdom cannot paint, so it says in words which exercise it
 * shows and what it does. `vi.mock('../figure/living', () => import('./test-figure'));`
 */
import { screen } from '@testing-library/react';
import type { Act } from '../figure/living';
import type { Scene } from '../figure/scene';
import { SCENES } from '../figure/scenes';
import { scenes as PARTS } from '../figure/scenes/parts';

const names = new Map(
  Object.entries({ ...SCENES, ...PARTS }).map(([name, scene]) => [scene, name]),
);

/** Only the exercises count. The coach also cheers, and looks out of the daily advice. */
export function Living({ scene, act }: { scene: Scene; act: Act }) {
  const name = names.get(scene);
  return name ? <i data-testid="coach">{`${name}: ${act}`}</i> : null;
}

/** What the coach does now, "chin-tuck: hold", or null when it is not on the screen. */
export const shown = () => screen.queryByTestId('coach')?.textContent ?? null;

/** True for the second side: the same picture in a mirror. */
export const mirrored = () =>
  !!screen.getByTestId('coach').parentElement?.className.includes('-scale-x-100');
