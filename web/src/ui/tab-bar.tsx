import { NavLink, Outlet } from 'react-router';
import { useText } from '../text';
import { Icon } from './icon';

/** The three main screens, with the tabs below them. */
export function TabBar() {
  const text = useText();
  const tabs = [
    { to: '/', name: text.tab_workouts, icon: 'list' },
    { to: '/progress', name: text.tab_progress, icon: 'chart' },
    { to: '/me', name: text.tab_me, icon: 'me' },
  ] as const;
  return (
    <div className="flex min-h-dvh flex-col">
      <Outlet />
      <nav className="sticky bottom-0 z-10 h-(--tabs) border-t border-track bg-ground pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid h-full max-w-xl grid-cols-3">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              className="grid min-w-0 place-content-center justify-items-center gap-0.5 text-[min(var(--text-sm),5.5vw)] font-semibold text-soft aria-[current=page]:text-green"
            >
              <Icon name={tab.icon} />
              {tab.name}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
