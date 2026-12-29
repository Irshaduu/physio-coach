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
import { keepLanguage, useLanguage } from './text';
import { review } from './text/review';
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
    keepLanguage(language);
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

/**
 * The server wants the password again. Opens Sign in once; whoever goes back can use the app, and
 * what they do waits on the phone. Never in the middle of something.
 */
function OpenSignIn() {
  const needed = useNeedsSignIn();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const asked = useRef(false);
  const busy = !TABS.includes(pathname); // a workout, or a half-filled form
  useEffect(() => {
    if (!needed) asked.current = false;
    if (!needed || busy || asked.current) return;
    asked.current = true;
    navigate('/sign-in');
  }, [needed, busy, navigate]);
  return null;
}

/**
 * Shaky hands tap twice. The second tap is thrown away if it would do something else than the first
 * one: when another screen or another button is at the same place by then, or when the button would
 * take back what it has just done. Other places work at once, and so does the same button again.
 */
function useNoSecondTap() {
  const { pathname, search } = useLocation();
  const place = pathname + search;
  const last = useRef({ place, does: '', x: 0, y: 0, at: Number.NEGATIVE_INFINITY });
  return (event: MouseEvent) => {
    // A key or a screen reader has no detail. A label passes its tap on to its own switch.
    if (!event.detail || event.target instanceof HTMLInputElement) return;
    const { clientX: x, clientY: y } = event;
    const before = last.current;
    last.current = { place, does: whatItDoes(event.target), x, y, at: performance.now() };
    const { does, at } = last.current;
    const wait = place !== before.place ? 1000 : does !== before.does ? 500 : 0;
    if (Math.hypot(x - before.x, y - before.y) >= 48 || at - before.at >= wait) return;
    event.preventDefault();
    event.stopPropagation();
  };
}

/** The name of what was tapped, and whether it is on: a tap would then turn it off. */
function whatItDoes(target: EventTarget): string {
  const button = target instanceof Element && target.closest('a, button, label');
  if (!button) return '';
  const on = button instanceof HTMLLabelElement && (button.control as HTMLInputElement)?.checked;
  const name = button.getAttribute('aria-label') ?? button.textContent;
  return `${name} ${on || button.getAttribute('aria-pressed')}`;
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
  const text = review[useLanguage()];
  if (FULL.includes(useLocation().pathname)) return null;
  return <p className="bg-raised px-4 py-2 text-center text-sm">{text.note}</p>;
}
