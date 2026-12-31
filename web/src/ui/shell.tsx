import { NavLink, Outlet, useLocation } from 'react-router';
import { useOpenSession } from '../coach';
import { useIsNew } from '../db';
import { ContinueBar } from '../screens/continue-bar';
import { useText } from '../text';
import { Icon } from './icon';
import { LanguageButton } from './language-button';
import { Brand } from './logo';
import { Words } from './words';

export const TABS = ['/', '/exercises', '/progress', '/me'];

/**
 * Around every screen except a running session. On a phone the four places are tabs below the main
 * screens; on a computer they are a bar at the side, always, and wide where there is room. In the
 * page it comes first: with the keyboard nobody has to go through a hundred exercises to reach it.
 */
export function Shell() {
  const text = useText();
  const { pathname } = useLocation();
  const main = TABS.includes(pathname);
  const open = useOpenSession();
  const isNew = useIsNew();
  const waits = main && pathname !== '/' && open; // Home has its own large button
  // The first page of all has the whole screen: there is nothing yet in the four places.
  const hasPlaces = pathname !== '/' || isNew === false || !!open;
  const places = [
    { to: '/', name: text.tab_home, icon: 'home' },
    { to: '/exercises', name: text.tab_exercises, icon: 'exercises' },
    { to: '/progress', name: text.tab_progress, icon: 'progress' },
    { to: '/me', name: text.tab_me, icon: 'me' },
  ] as const;
  return (
    <div
      className={`flex min-h-dvh flex-col ${hasPlaces ? 'desk:pl-(--side)' : ''} ${waits ? 'waits' : ''}`}
    >
      {hasPlaces && (
        <nav
          className={`sticky bottom-0 z-20 order-last h-(--nav) border-t border-line bg-ground pb-[env(safe-area-inset-bottom)] desk:fixed desk:inset-y-0 desk:left-0 desk:flex desk:h-auto desk:flex-col desk:w-(--side) desk:border-t-0 desk:border-r desk:bg-transparent desk:px-2.5 desk:py-7 broad:px-4 ${main ? '' : 'hidden'}`}
        >
          <div className="hidden justify-center pb-7 desk:flex broad:justify-start broad:px-3 broad:pb-9">
            <Brand word="desk:sr-only broad:not-sr-only" />
          </div>
          <div className="mx-auto grid h-full max-w-xl grid-cols-4 desk:mx-0 desk:h-auto desk:max-w-none desk:grid-cols-1 desk:gap-1.5">
            {places.map((place) => (
              <NavLink
                key={place.to}
                to={place.to}
                end={place.to === '/'}
                className="group grid min-w-0 place-content-center justify-items-center gap-0.5 rounded-field text-tab font-medium text-soft aria-[current=page]:text-ink desk:min-h-17 desk:hover:bg-track broad:flex broad:min-h-13 broad:items-center broad:justify-start broad:gap-3.5 broad:px-4 broad:text-base broad:aria-[current=page]:bg-raised broad:aria-[current=page]:outline broad:aria-[current=page]:outline-line"
              >
                <span className="grid h-8 w-15 place-items-center rounded-full group-aria-[current=page]:bg-raised group-aria-[current=page]:text-green broad:h-auto broad:w-auto broad:group-aria-[current=page]:bg-transparent">
                  <Icon name={place.icon} />
                </span>
                <Words>{place.name}</Words>
              </NavLink>
            ))}
          </div>
          <NavLink
            to="/ask"
            className="mt-auto grid place-content-center justify-items-center gap-1 rounded-field text-center text-tab leading-tight font-medium text-soft hover:bg-track aria-[current=page]:text-ink pocket:hidden desk:min-h-17 broad:flex broad:min-h-13 broad:items-center broad:justify-start broad:gap-3.5 broad:px-4 broad:text-left broad:text-base broad:aria-[current=page]:bg-raised"
          >
            <Icon name="ask" />
            {text.ask_title}
          </NavLink>
          <LanguageButton className="justify-center rounded-field text-tab text-soft hover:bg-track pocket:hidden desk:min-h-17 desk:flex-col desk:gap-1 broad:min-h-13 broad:flex-row broad:justify-start broad:gap-3.5 broad:px-4 broad:text-base" />
        </nav>
      )}
      <Outlet />
      {waits && (
        <div className="pointer-events-none z-20 mx-auto w-full max-w-xl roomy:sticky roomy:bottom-(--nav) bg-linear-to-t from-ground from-55% to-transparent px-5 pt-1 pb-2 *:pointer-events-auto desk:mr-10 desk:max-w-md desk:bg-none desk:px-0">
          <ContinueBar open={waits} />
        </div>
      )}
    </div>
  );
}
