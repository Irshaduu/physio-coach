import { useEffect, useRef } from 'react';
import { type Location, type NavigateOptions, useLocation, useNavigate } from 'react-router';

const TOO_LONG = 2000; // then it did not work, and somebody may try again
/** The page that is being left, and since when. */
let left: { page: Location | null; at: number } = { page: null, at: 0 };

/**
 * Leads to another page, or so many steps back. That takes a moment, on a slow phone a longer one.
 * Until then the old page is still there, and nothing on it may lead on once more: somebody would
 * stand one page too far back, or outside the app.
 */
export function useLeave(): (to: number | string, options?: NavigateOptions) => void {
  const navigate = useNavigate();
  const page = useLocation();
  return (to, options) => {
    const at = performance.now();
    if (left.page === page && at - left.at < TOO_LONG) return;
    left = { page, at };
    if (typeof to === 'number') navigate(to);
    else navigate(to, options);
  };
}

/** False as soon as the screen is gone: an answer that comes later must not lead anybody away. */
export function useIsHere(): () => boolean {
  const isHere = useRef(false);
  useEffect(() => {
    isHere.current = true;
    return () => {
      isHere.current = false;
    };
  }, []);
  return () => isHere.current;
}
