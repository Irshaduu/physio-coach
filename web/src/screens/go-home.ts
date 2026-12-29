import { useLocation, useNavigate } from 'react-router';

/** Home hands this to the next screen: from there the way back is one step. */
export const FROM_HOME = { home: 1 };

/**
 * Goes to Home. Not a second time into the history: the phone's back key would seem to do nothing.
 * `stays`: the screen itself is worth coming back to.
 */
export function useGoHome({ stays = false } = {}): () => void {
  const navigate = useNavigate();
  const { state } = useLocation();
  return () => (state?.home ? navigate(-state.home) : navigate('/', { replace: !stays }));
}
