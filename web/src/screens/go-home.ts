import { useLocation, useNavigate } from 'react-router';

/** Home hands this to the session: from there the way back is one step. */
export const FROM_HOME = { home: true };

/** Goes to Home. Not a second time into the history: the phone's back key would seem to do nothing. */
export function useGoHome(): () => void {
  const navigate = useNavigate();
  const { state } = useLocation();
  return () => (state?.home ? navigate(-1) : navigate('/', { replace: true }));
}
