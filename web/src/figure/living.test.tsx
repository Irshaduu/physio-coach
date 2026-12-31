/** The coach moves with the voice, and nothing runs when nothing moves or nobody can see it. */
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bestView } from './best-view';
import { BodyFigure } from './body-figure';
import { type Act, Living } from './living';
import { paint } from './paint';
import { picture, type Scene } from './scene';

vi.mock('./paint');
vi.mock('./scene');
vi.mock('./best-view');

const FRAME = { at: [0, 0], wide: 2 } as const;
const HELD: Scene = { poses: [{}, {}], frame: FRAME };
let seen = (_: boolean) => {};

beforeEach(() => {
  const pictures = ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] as const;
  vi.useFakeTimers({ toFake: [...pictures, 'setTimeout', 'clearTimeout'] });
  vi.advanceTimersByTime(5000); // the app is open for a while already
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    {} as unknown as CanvasRenderingContext2D & null,
  );
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(tell: (all: object[]) => void) {
        seen = (isIntersecting) => tell([{ isIntersecting }]);
      }
      observe() {
        seen(true); // as a browser does at once
      }
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.mocked(picture).mockClear();
});

/** Where the figure is now, from the first pose (0) to the last one (1). */
const place = () => Number(vi.mocked(picture).mock.lastCall?.[1]?.toFixed(2));
/** All its places while so many seconds go by. */
function during(seconds: number): number[] {
  const before = vi.mocked(picture).mock.calls.length;
  act(() => void vi.advanceTimersByTime(seconds * 1000));
  return vi
    .mocked(picture)
    .mock.calls.slice(before)
    .map(([, t]) => t);
}
const show = (scene: Scene, act: Act, seconds?: number) => {
  const view = render(<Living scene={scene} act={act} seconds={seconds} />);
  return (next: Act) => view.rerender(<Living scene={scene} act={next} seconds={seconds} />);
};

describe('an exercise that is held', () => {
  it('goes there, stays, comes back, and paints nothing in between', () => {
    const next = show(HELD, 'hold');
    const way = during(1);
    expect(way).toEqual(way.toSorted((a, b) => a - b));
    expect(place()).toBe(1);
    expect(during(10)).toEqual([]);
    next('rest');
    expect(during(1).length).toBeGreaterThan(10);
    expect(place()).toBe(0);
    expect(during(10)).toEqual([]);
  });

  it('is shown six times, and then rests in the held position', () => {
    show(HELD, 'show');
    const places = during(40);
    const arrivals = places.filter((t, index) => t === 1 && places[index - 1] !== 1);
    expect(arrivals).toHaveLength(7); // the last time it stays
    expect(place()).toBe(1);
    expect(during(10)).toEqual([]);
  });

  it('is shown without a single picture while it stays in a position', () => {
    show(HELD, 'show');
    during(1);
    expect(place()).toBe(1);
    expect(during(1.1)).toEqual([]);
    expect(during(0.6).length).toBeGreaterThan(10); // on the way back
    expect(place()).toBeLessThan(0.5);
  });

  it('comes back from where it is when the coach is interrupted', () => {
    const next = show(HELD, 'hold');
    during(0.45);
    const half = place();
    expect(half).toBeGreaterThan(0.2);
    expect(half).toBeLessThan(0.8);
    next('rest');
    expect(Math.max(...during(1))).toBeLessThanOrEqual(half + 0.01);
    expect(place()).toBe(0);
  });
});

describe('an exercise that moves', () => {
  it('goes there and back as long as the seconds count', () => {
    const next = show({ ...HELD, moves: 'back', pace: 2000 }, 'hold');
    during(1);
    expect(place()).toBeCloseTo(1, 1);
    during(1);
    expect(place()).toBeCloseTo(0, 1);
    expect(during(60).length).toBeGreaterThan(1000);
    next('rest');
    during(1);
    expect(place()).toBe(0);
    expect(during(10)).toEqual([]);
  });

  it('goes slowly, for as long as it is counted', () => {
    show({ ...HELD, moves: 'slow' }, 'hold', 8);
    during(4);
    expect(place()).toBeCloseTo(0.5, 1);
    during(4.1);
    expect(place()).toBe(1);
    expect(during(10)).toEqual([]);
  });

  it('goes on around the circle to its beginning, instead of all the way back', () => {
    const next = show({ ...HELD, moves: 'round', pace: 4000 }, 'hold', 20);
    during(3);
    expect(place()).toBeCloseTo(0.75, 1);
    next('rest');
    expect(Math.min(...during(1))).toBeGreaterThanOrEqual(0.74);
    expect(place()).toBe(1); // the same place as 0
  });

  it('goes round, and the other way after half of the time', () => {
    show({ ...HELD, moves: 'round', pace: 4000, turns: true }, 'hold', 20);
    during(1);
    expect(place()).toBeCloseTo(0.25, 1);
    during(8.5);
    const [before, then] = [place(), during(0.2).at(-1) as number];
    expect(then).toBeGreaterThan(before);
    during(1);
    const [later, last] = [place(), during(0.2).at(-1) as number];
    expect(last).toBeLessThan(later);
  });
});

describe('nothing runs', () => {
  it('while the app opens: only then the coach begins to show an exercise', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'performance', 'setTimeout'], now: 0 });
    show({ ...HELD, moves: 'back' }, 'show');
    expect(during(2)).toEqual([]);
    expect(during(2).length).toBeGreaterThan(50);
  });

  it('while the coach is out of sight', () => {
    show({ ...HELD, moves: 'back' }, 'hold');
    during(1);
    act(() => seen(false));
    during(0.1);
    expect(during(60)).toEqual([]);
    act(() => seen(true));
    expect(during(1).length).toBeGreaterThan(10);
  });

  it('for people who want less movement: the coach is in place at once', () => {
    vi.stubGlobal('matchMedia', (question: string) => ({
      matches: question === '(prefers-reduced-motion: reduce)',
    }));
    const next = show({ ...HELD, moves: 'back' }, 'hold');
    expect(place()).toBe(1);
    expect(during(10)).toEqual([]);
    next('rest');
    expect(place()).toBe(0);
    expect(during(10)).toEqual([]);
  });

  it('for a picture with one pose, or after the screen is left', () => {
    show({ ...HELD, poses: [{}] }, 'show');
    expect(during(10)).toEqual([]);
    const { unmount } = render(<Living scene={{ ...HELD, moves: 'back' }} act="hold" />);
    during(1);
    unmount();
    expect(during(10)).toEqual([]);
  });
});

it('fills its stage only where that is asked for', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
  vi.spyOn(HTMLCanvasElement.prototype, 'clientHeight', 'get').mockReturnValue(200);
  vi.mocked(picture).mockReturnValue({ shapes: [], box: [0, 0, 4, 3] });
  vi.mocked(bestView).mockReturnValue([1, 0, 3, 2]);
  const painted = () => vi.mocked(paint).mock.lastCall?.[1].box;
  const { unmount } = render(<Living scene={HELD} act="rest" />);
  expect(painted()).toEqual([0, 0, 4, 3]);
  unmount();
  render(<Living scene={HELD} act="rest" fills />);
  expect(bestView).toHaveBeenLastCalledWith(HELD, 300, 200);
  expect(painted()).toEqual([1, 0, 3, 2]);
});

it('the body map turns to its back for the back, then stands still', () => {
  const turned = () => vi.mocked(picture).mock.lastCall?.[2];
  const glows = () => vi.mocked(picture).mock.lastCall?.[0].feel?.map(({ joint }) => joint);
  const view = render(<BodyFigure part={null} onPoint={() => {}} />);
  expect([turned(), glows()]).toEqual([0, undefined]);
  view.rerender(<BodyFigure part="lower-back" onPoint={() => {}} />);
  during(1);
  expect([turned(), glows()]).toEqual([180, ['waist']]);
  expect(during(10)).toEqual([]);
  view.rerender(<BodyFigure part="knee" onPoint={() => {}} />);
  during(1);
  expect([turned(), glows()]).toEqual([0, ['kneeL', 'kneeR']]);
  expect(during(10)).toEqual([]);
});
