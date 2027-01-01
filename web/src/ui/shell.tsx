import { NavLink, Outlet, useLocation } from 'react-router';
import { useOpenSession } from '../coach';
import { useIsNew } from '../db';
import { ContinueBar } from '../screens/continue-bar';
import { JessieButton } from '../screens/jessie';
import { useText } from '../text';
import { Icon } from './icon';
import { LanguageButton } from './language-button';
import { Brand } from './logo';
import { Words } from './words';

export const TABS = ['/', '/exercises', '/progress', '/me'];

/**
 * Around every screen except a running session. On a phone the four places are tabs below the main
 * screens, with Jessie at their end; on a computer they are a bar at the side, always, and wide where
 * there is room. In the page it comes first: with the keyboard nobody has to go through a hundred
 * exercises to reach it.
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
          className={`sticky bottom-0 z-30 order-last flex h-(--nav) justify-center border-t border-line bg-ground px-1 pb-[env(safe-area-inset-bottom)] desk:fixed desk:inset-y-0 desk:left-0 desk:flex desk:h-auto desk:flex-col desk:justify-start desk:w-(--side) desk:border-t-0 desk:border-r desk:bg-transparent desk:px-2.5 desk:py-7 broad:px-4 ${main ? '' : 'hidden'}`}
        >
          <div className="hidden justify-center pb-7 desk:flex broad:justify-start broad:px-3 broad:pb-9">
            <Brand word="desk:sr-only broad:not-sr-only" />
          </div>
          <div className="flex h-full max-w-lg flex-1 desk:grid desk:h-auto desk:max-w-none desk:flex-none desk:gap-1.5">
            {places.map((place) => (
              <NavLink
                key={place.to}
                to={place.to}
                end={place.to === '/'}
                className="group grid min-w-0 flex-auto place-content-center justify-items-center gap-0.5 rounded-field text-tab font-medium text-soft aria-[current=page]:text-ink desk:min-h-17 desk:hover:bg-track broad:flex broad:min-h-13 broad:items-center broad:justify-start broad:gap-3.5 broad:px-4 broad:text-base broad:aria-[current=page]:bg-raised broad:aria-[current=page]:outline broad:aria-[current=page]:outline-line"
              >
                <span className="grid h-8 w-12 place-items-center rounded-full min-[24rem]:w-15 group-aria-[current=page]:bg-raised group-aria-[current=page]:text-green broad:h-auto broad:w-auto broad:group-aria-[current=page]:bg-transparent">
                  <Icon name={place.icon} />
                </span>
                <Words>{place.name}</Words>
              </NavLink>
            ))}
          </div>
          <JessieButton className="flex-col justify-end px-1 pb-[5px] text-tab font-medium desk:mt-auto desk:gap-1.5 desk:rounded-field desk:px-0 desk:py-2 desk:text-center desk:hover:bg-track broad:flex-row broad:justify-start broad:gap-3.5 broad:px-3 broad:text-base" />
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
