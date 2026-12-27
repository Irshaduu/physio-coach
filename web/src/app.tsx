import { type MouseEvent, useEffect, useRef } from 'react';
import {
  BrowserRouter,
  MemoryRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router';
import { useNeedsSignIn, useNotSaved } from './db';
import { CoachScreen } from './screens/coach';
import { DemoScreen } from './screens/demo';
import { EditScreen } from './screens/edit';
import { ExerciseScreen } from './screens/exercise';
import { ExercisesScreen } from './screens/exercises';
import { FinishedScreen } from './screens/finished';
import { MeScreen } from './screens/me';
import { ProgressScreen } from './screens/progress';
import { SaveScreen } from './screens/save';
import { SignInScreen } from './screens/sign-in';
import { TodayScreen } from './screens/today';
import { useLanguage, useText } from './text';
import { review } from './text/review';
import { Shell } from './ui/shell';

const REVIEW = import.meta.env.MODE === 'review';
/** The review build runs inside another page, so it keeps its addresses to itself. */
const Router = REVIEW ? MemoryRouter : BrowserRouter;

export function App() {
  const language = useLanguage();
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <Router>
      {REVIEW && <ReviewNote />}
      <OpenSignIn />
      <Screens />
    </Router>
  );
}

/**
 * The server wants the password again. Opens Sign in once; whoever goes back can use the app, and
 * what they do waits on the phone. Never in the middle of something.
 */
function OpenSignIn() {
  const needed = useNeedsSignIn();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const asked = useRef(false);
  const busy = !['/', '/exercises', '/progress', '/me'].includes(pathname); // a workout, or a half-filled form
  useEffect(() => {
    if (!needed) asked.current = false;
    if (!needed || busy || asked.current) return;
    asked.current = true;
    navigate('/sign-in');
  }, [needed, busy, navigate]);
  return null;
}

/** Whatever did not fit on the phone, on whatever screen. */
function NotSaved() {
  const text = useText();
  if (!useNotSaved()) return null;
  return (
    <p role="alert" className="sticky top-0 z-30 bg-coral px-4 py-2 text-center text-ground">
      {text.save_failed}
    </p>
  );
}

/**
 * Shaky hands tap twice. When the first tap opened another screen, or another part of the body, the
 * second one would press what lies at the same place there. And on a button that is on or off it
 * would take back what the first one did. So it is thrown away. Other places work at once.
 */
function useNoSecondTap() {
  const { pathname, search } = useLocation();
  const place = pathname + search;
  const last = useRef({ place, x: 0, y: 0, at: Number.NEGATIVE_INFINITY });
  return (event: MouseEvent) => {
    if (!event.detail) return; // a key, or a screen reader
    const { clientX: x, clientY: y } = event;
    const before = last.current;
    last.current = { place, x, y, at: performance.now() };
    const isSwitch = event.target instanceof Element && event.target.closest('[aria-pressed]');
    const wait = place !== before.place ? 1000 : isSwitch ? 500 : 0;
    const near = Math.hypot(x - before.x, y - before.y) < 48;
    if (!near || last.current.at - before.at >= wait) return;
    event.preventDefault();
    event.stopPropagation();
  };
}

export function Screens() {
  return (
    <div className="contents" onClickCapture={useNoSecondTap()}>
      <NotSaved />
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<TodayScreen />} />
          <Route path="exercises" element={<ExercisesScreen />} />
          <Route path="exercises/:id" element={<ExerciseScreen />} />
          <Route path="progress" element={<ProgressScreen />} />
          <Route path="me" element={<MeScreen />} />
          <Route path="new" element={<EditScreen />} />
          <Route path="workouts/:id" element={<EditScreen />} />
          <Route path="save" element={<SaveScreen />} />
          <Route path="sign-in" element={<SignInScreen />} />
        </Route>
        <Route path="go" element={<CoachScreen />} />
        <Route path="done" element={<FinishedScreen />} />
        <Route path="demo" element={<DemoScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

function ReviewNote() {
  const text = review[useLanguage()];
  if (useLocation().pathname === '/go') return null; // a session fills the whole screen
  return <p className="bg-raised px-4 py-2 text-center text-sm">{text.note}</p>;
}
