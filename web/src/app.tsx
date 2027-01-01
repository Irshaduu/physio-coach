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
import { useVoice } from './coach';
import { useNeedsSignIn } from './db';
import { AskScreen } from './screens/ask';
import { CoachScreen } from './screens/coach';
import { DemoScreen } from './screens/demo';
import { EditScreen } from './screens/edit';
import { ExerciseScreen } from './screens/exercise';
import { ExercisesScreen } from './screens/exercises';
import { FinishedScreen } from './screens/finished';
import { GoogleScreen } from './screens/google';
import { HomeScreen } from './screens/home';
import { MeScreen } from './screens/me';
import { PlanScreen } from './screens/plan';
import { PrivacyScreen } from './screens/privacy';
import { ProgressScreen } from './screens/progress';
import { SaveScreen } from './screens/save';
import { SignInScreen } from './screens/sign-in';
import { useLanguage, useText } from './text';
import { Mishap } from './ui/mishap';
import { NotSaved } from './ui/not-saved';
import { Shell, TABS } from './ui/shell';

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
      <Voice />
      <OpenSignIn />
      <Mishap>
        <Screens />
      </Mishap>
    </Router>
  );
}

/** The coach's voice is on the phone before anybody presses Start. */
function Voice() {
  useVoice();
  return null;
}

/** Here somebody is signing in already. */
const SIGN_IN = ['/sign-in', '/google'];

/**
 * The server wants the password again. Opens Sign in once; whoever goes back can use the app, and
 * what they do waits on the phone. Never in the middle of something. Who is signing in has been
 * asked, too: that they are in is heard here a moment later, when Home may be open already.
 */
function OpenSignIn() {
  const needed = useNeedsSignIn();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const asked = useRef(false);
  const isThere = SIGN_IN.includes(pathname);
  const busy = !TABS.includes(pathname); // a workout, or a half-filled form
  useEffect(() => {
    if (!needed || isThere) asked.current = needed;
    if (!needed || busy || asked.current) return;
    asked.current = true;
    navigate('/sign-in');
  }, [needed, isThere, busy, navigate]);
  return null;
}

/** On a button that may be tapped as quickly as somebody likes: more, and more, and more. */
const QUICK = '[data-quick]';

/**
 * Shaky hands tap twice. The second tap at the same place is thrown away. Another screen or another
 * button may be there by then; the same button would take back what it has just done; or, on a slow
 * phone, open the next page twice. Other places work at once, and this one half a second after the
 * last tap that did something: who goes on tapping is heard.
 */
function useNoSecondTap() {
  const { pathname, search } = useLocation();
  const place = pathname + search;
  const start = { place, quick: null as Element | null, x: 0, y: 0, at: Number.NEGATIVE_INFINITY };
  const last = useRef(start);
  return (event: MouseEvent) => {
    // A key or a screen reader has no detail. A label passes its tap on to its own switch.
    if (!event.detail || event.target instanceof HTMLInputElement) return;
    const { clientX: x, clientY: y } = event;
    const before = last.current;
    const quick = event.target instanceof Element ? event.target.closest(QUICK) : null;
    const at = performance.now();
    const wait = place !== before.place ? 1000 : quick && quick === before.quick ? 0 : 500;
    if (Math.hypot(x - before.x, y - before.y) >= 48 || at - before.at >= wait) {
      last.current = { place, quick, x, y, at };
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };
}

/** These fill the screen exactly, and have a place of their own for messages. */
const FULL = ['/', '/go'];

export function Screens() {
  return (
    <div className="contents" onClickCapture={useNoSecondTap()}>
      {!FULL.includes(useLocation().pathname) && <NotSaved className="sticky top-0 z-30" />}
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<HomeScreen />} />
          <Route path="plan" element={<PlanScreen />} />
          <Route path="exercises" element={<ExercisesScreen />} />
          <Route path="exercises/:id" element={<ExerciseScreen />} />
          <Route path="progress" element={<ProgressScreen />} />
          <Route path="me" element={<MeScreen />} />
          <Route path="ask" element={<AskScreen />} />
          <Route path="new" element={<EditScreen />} />
          <Route path="workouts/:id" element={<EditScreen />} />
          <Route path="save" element={<SaveScreen />} />
          <Route path="sign-in" element={<SignInScreen />} />
          <Route path="privacy" element={<PrivacyScreen />} />
        </Route>
        <Route path="google" element={<GoogleScreen />} />
        <Route path="go" element={<CoachScreen />} />
        <Route path="done" element={<FinishedScreen />} />
        <Route path="demo" element={<DemoScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

function ReviewNote() {
  const text = useText();
  if (FULL.includes(useLocation().pathname)) return null;
  return <p className="bg-raised px-4 py-2 text-center text-sm">{text.review}</p>;
}
