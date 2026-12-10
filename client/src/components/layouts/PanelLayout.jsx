import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Menu, X, LogOut, ArrowRight } from 'lucide-react';
import Logo from '../Logo';
import LanguageSwitcher from '../LanguageSwitcher';
import { Avatar } from '../UserMenu';
import { useAuth } from '../../store/AuthContext';

// Sidebar layout shared by the Super Admin and Owner panels.
// navItems: [{ to, labelKey, icon, end?, soon? }]
export default function PanelLayout({ titleKey, navItems, home }) {
  const { t } = useTranslation();
  const { user, tenant, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate(home === '/super-admin' ? '/super-admin/login' : '/');
  };
  const plan = ['active', 'past_due'].includes(tenant?.subscription?.status) ? tenant.subscription.planName || tenant.subscription.plan : null;

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 py-5">
        <Logo to={home} />
        <button className="rounded-lg p-1 md:hidden" onClick={() => setOpen(false)} aria-label={t('common.close')}><X className="h-5 w-5" /></button>
      </div>

      {tenant && (
        <div className="mx-3 mb-4 rounded-2xl bg-sand p-3">
          <p className="truncate text-sm font-semibold">{tenant.name}</p>
          {plan && <span className="mt-1.5 inline-block rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">{plan}</span>}
          <Link to="/owner/properties" onClick={() => setOpen(false)} className="mt-2 flex items-center gap-1 text-xs font-medium text-brand hover:underline">
            {t('dashboard.properties.manage')} <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      )}
      {!tenant && <p className="mb-2 px-6 text-xs font-bold uppercase tracking-wider text-gray-400">{t(titleKey)}</p>}

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
        {navItems.map(({ to, labelKey, icon: Icon, end, soon }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-brand text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100 hover:text-ink'
              }`
            }
          >
            {Icon && <Icon className="h-[18px] w-[18px]" />}
            <span className="flex-1">{t(labelKey)}</span>
            {soon && <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-500">{t('common.soon')}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-gray-100 p-3">
        <div className="flex items-center gap-3 rounded-xl p-2">
          <Avatar user={user} className="h-9 w-9 text-sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{user?.firstName} {user?.lastName}</p>
            <p className="truncate text-xs text-gray-500">{user?.email}</p>
          </div>
          <button onClick={handleLogout} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-ink" title={t('nav.logout')} aria-label={t('nav.logout')}>
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-sand">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-gray-200/70 bg-white md:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="relative h-full w-72 bg-white shadow-xl animate-fade-up">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-gray-200/70 bg-white/80 px-4 py-3 backdrop-blur md:px-8">
          <button className="rounded-lg p-1.5 hover:bg-gray-100 md:hidden" onClick={() => setOpen(true)} aria-label={t('nav.menu')}>
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-semibold md:hidden">{t(titleKey)}</span>
          <div className="ml-auto flex items-center gap-3">
            <LanguageSwitcher />
          </div>
        </header>
        <main className="flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
