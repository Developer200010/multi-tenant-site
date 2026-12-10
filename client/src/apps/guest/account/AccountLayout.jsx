import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Luggage, UserRound } from 'lucide-react';
import { Avatar } from '../../../components/UserMenu';
import { useAuth } from '../../../store/AuthContext';

// Visitor dashboard: trips + profile, inside the public site chrome.
export default function AccountLayout() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const tabs = [
    { to: '/account/bookings', label: t('account.trips'), icon: Luggage },
    { to: '/account/profile', label: t('account.profile'), icon: UserRound },
  ];
  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      <div className="flex items-center gap-4">
        <Avatar user={user} className="h-14 w-14 text-lg" />
        <div className="min-w-0">
          <h1 className="truncate font-display text-3xl font-semibold">{t('account.hello', { name: user.firstName })}</h1>
          <p className="truncate text-sm text-gray-500">{user.email}</p>
        </div>
      </div>
      <nav className="mt-6 flex gap-1 border-b border-gray-200">
        {tabs.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to}
            className={({ isActive }) => `-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${isActive ? 'border-brand text-brand' : 'border-transparent text-gray-500 hover:text-ink'}`}>
            <Icon className="h-4 w-4" />{label}
          </NavLink>
        ))}
      </nav>
      <div className="pt-8"><Outlet /></div>
    </div>
  );
}
