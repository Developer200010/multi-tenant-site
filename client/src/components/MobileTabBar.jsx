import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Compass, Search, Store, Luggage, LayoutDashboard, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../store/AuthContext';
import { Avatar } from './UserMenu';

// App-style bottom tab bar — phones only (hidden from md up).
export default function MobileTabBar() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { pathname } = useLocation();

  // Focused flows (checkout) get the full screen
  if (pathname.startsWith('/book/')) return null;

  const fourth = user?.role === 'owner'
    ? { to: '/owner', label: t('tab.dashboard'), icon: LayoutDashboard }
    : user?.role === 'superadmin'
      ? { to: '/super-admin', label: t('tab.admin'), icon: ShieldCheck }
      : { to: '/account/bookings', label: t('tab.trips'), icon: Luggage, match: '/account/bookings' };

  const tabs = [
    { to: '/', label: t('tab.explore'), icon: Compass, end: true },
    { to: '/search', label: t('tab.search'), icon: Search },
    { to: '/storefronts', label: t('tab.hosts'), icon: Store },
    fourth,
    { to: '/me', label: t('tab.profile'), icon: UserRound, match: ['/me', '/account/profile'], profile: true },
  ];

  const isActive = (tab, navActive) => {
    if (!tab.match) return navActive;
    return [].concat(tab.match).some((m) => pathname.startsWith(m));
  };

  return (
    // Floating glass dock, lifted off the screen edge (respects the iPhone home indicator)
    <nav
      aria-label={t('tab.label')}
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5 rounded-[26px] border border-white/60 bg-white/90 p-1.5 shadow-[0_10px_40px_rgb(15_76_92/0.22)] ring-1 ring-black/5 backdrop-blur-xl">
        {tabs.map((tab) => (
          <li key={tab.to}>
            <NavLink to={tab.to} end={tab.end} className="block rounded-[20px] active:scale-95 transition-transform">
              {({ isActive: navActive }) => {
                const on = isActive(tab, navActive);
                const Icon = tab.icon;
                return (
                  <span className={`flex flex-col items-center gap-1 rounded-[20px] py-1.5 text-[11px] font-bold tracking-tight transition-colors duration-300
                    ${on ? 'text-ink' : 'text-gray-600'}`}>
                    <span className={`flex h-9 w-12 items-center justify-center rounded-2xl transition-all duration-300
                      ${on ? 'bg-ink text-white shadow-[0_6px_16px_rgb(0_0_0/0.25)]' : ''}`}>
                      {tab.profile && user
                        ? <Avatar user={user} className={`h-6.5 w-6.5 text-[10px] font-bold ${on ? 'ring-2 ring-white' : 'ring-2 ring-gray-200'}`} />
                        : <Icon className="h-5.5 w-5.5" strokeWidth={on ? 2.6 : 2.2} />}
                    </span>
                    <span className="max-w-full truncate px-0.5">{tab.label}</span>
                  </span>
                );
              }}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
