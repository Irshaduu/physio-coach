import { useEffectEvent, useLayoutEffect } from 'react';

const TWICE = 500; // shaky hands press twice

let pressed = Number.NEGATIVE_INFINITY; // on whatever screen: Pause leads to another one

/** On a computer the space bar presses the large round button, unless another one has the focus. */
export function useSpaceKey(on: boolean, act: () => void): void {
  const press = useEffectEvent((event: KeyboardEvent) => {
    const free = !(event.target instanceof Element && event.target.closest('button, a, dialog'));
    if (event.key !== ' ' || event.repeat || !free) return;
    event.preventDefault();
    const now = performance.now();
    if (now - pressed < TWICE) return;
    pressed = now;
    act();
  });
  useLayoutEffect(() => {
    if (!on) return;
    const listen = (event: KeyboardEvent) => press(event);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [on]);
}
