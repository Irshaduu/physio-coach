import { NavLink, Outlet, useLocation } from 'react-router';
import { useText } from '../text';
import { Icon } from './icon';
import { Brand } from './logo';

const TABS = ['/', '/exercises', '/progress', '/me'];

/**
 * Around every screen except a running session. On a phone the four places are tabs below the main
 * screens; on a computer they are a bar at the side, always.
 */
export function Shell() {
  const text = useText();
  const { pathname } = useLocation();
  const main = TABS.includes(pathname);
  const places = [
    { to: '/', name: text.tab_today, icon: 'today' },
    { to: '/exercises', name: text.tab_exercises, icon: 'exercises' },
    { to: '/progress', name: text.tab_progress, icon: 'progress' },
    { to: '/me', name: text.tab_me, icon: 'me' },
  ] as const;
  return (
    <div className="flex min-h-dvh flex-col desk:pl-(--side)">
      <Outlet />
      <nav
        className={`sticky bottom-0 z-20 h-(--tabs) border-t border-line bg-ground pb-[env(safe-area-inset-bottom)] desk:fixed desk:inset-y-0 desk:left-0 desk:block desk:h-auto desk:w-(--side) desk:border-t-0 desk:border-r desk:bg-transparent desk:px-4 desk:py-7 ${main ? '' : 'hidden'}`}
      >
        <div className="hidden px-3 pb-9 desk:block">
          <Brand />
        </div>
        <div className="mx-auto grid h-full max-w-xl grid-cols-4 desk:h-auto desk:max-w-none desk:grid-cols-1 desk:gap-1.5">
          {places.map((place) => (
            <NavLink
              key={place.to}
              to={place.to}
              end={place.to === '/'}
              className="group grid min-w-0 place-content-center justify-items-center gap-0.5 rounded-field text-tab font-medium text-soft aria-[current=page]:text-ink desk:flex desk:min-h-13 desk:items-center desk:justify-start desk:gap-3.5 desk:px-4 desk:text-base desk:hover:bg-track desk:aria-[current=page]:bg-raised desk:aria-[current=page]:outline desk:aria-[current=page]:outline-line"
            >
              <span className="grid h-8 w-15 place-items-center rounded-full group-aria-[current=page]:bg-raised group-aria-[current=page]:text-green desk:h-auto desk:w-auto desk:group-aria-[current=page]:bg-transparent">
                <Icon name={place.icon} />
              </span>
              {place.name}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
