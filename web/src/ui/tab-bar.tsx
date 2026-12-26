import { NavLink, Outlet } from 'react-router';
import { useText } from '../text';

/** The three main screens, with the tabs below them. */
export function TabBar() {
  const text = useText();
  const tabs = [
    { to: '/', name: text.tab_workouts },
    { to: '/progress', name: text.tab_progress },
    { to: '/me', name: text.tab_me },
  ];
  return (
    <div className="flex min-h-dvh flex-col">
      <main className="flex-1 p-5">
        <Outlet />
      </main>
      <nav className="sticky bottom-0 grid grid-cols-3 border-t border-track bg-ground pb-[env(safe-area-inset-bottom)]">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className="grid min-h-13.5 place-items-center text-sm font-semibold text-soft aria-[current=page]:text-green"
          >
            {tab.name}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
