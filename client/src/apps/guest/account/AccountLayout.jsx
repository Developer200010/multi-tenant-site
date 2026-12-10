import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Luggage, UserRound } from 'lucide-react';
import BackButton from '../../../components/BackButton';
import { Avatar } from '../../../components/UserMenu';
import { useAuth } from '../../../store/AuthContext';

// Visitor dashboard: trips + profile, inside the public site chrome.
export default function AccountLayout() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const onProfile = pathname.startsWith('/account/profile');
  const onBookingDetail = /^\/account\/bookings\/[^/]+/.test(pathname);
  const tabs = [
    { to: '/account/bookings', label: t('account.trips'), icon: Luggage },
    { to: '/account/profile', label: t('account.profile'), icon: UserRound },
  ];
  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-4 sm:px-6 md:pt-8 lg:px-8">
      {/* Phones: app-style screen header (tabs live in the bottom bar) */}
      <div className="flex items-center gap-1 md:hidden">
        {/* Back to wherever the user came from (falls back to the parent screen on a direct visit) */}
        <BackButton fallback={onBookingDetail ? '/account/bookings' : '/me'} />
        <h1 className="truncate font-display text-2xl font-semibold">{onProfile ? t('account.personal') : t('account.trips')}</h1>
      </div>

      {/* Tablet & desktop */}
      <div className="hidden items-center gap-4 md:flex">
        <Avatar user={user} className="h-14 w-14 text-lg" />
        <div className="min-w-0">
          <h1 className="truncate font-display text-3xl font-semibold">{t('account.hello', { name: user.firstName })}</h1>
          <p className="truncate text-sm text-gray-500">{user.email}</p>
        </div>
      </div>
      <nav className="mt-6 hidden gap-1 border-b border-gray-200 md:flex">
        {tabs.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to}
            className={({ isActive }) => `-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${isActive ? 'border-brand text-brand' : 'border-transparent text-gray-500 hover:text-ink'}`}>
            <Icon className="h-4 w-4" />{label}
          </NavLink>
        ))}
      </nav>
      <div className="pt-5 md:pt-8"><Outlet /></div>
    </div>
  );
}
