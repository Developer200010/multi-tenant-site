import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ChevronRight, Luggage, UserRound, KeyRound, Languages, Building2, LayoutDashboard, ShieldCheck,
  FileText, Lock, LogOut, LogIn, Sparkles, Search,
} from 'lucide-react';
import { useAuth } from '../../../store/AuthContext';
import { Avatar } from '../../../components/UserMenu';
import LanguageSwitcher from '../../../components/LanguageSwitcher';

const TONES = {
  brand: 'bg-brand-light text-brand',
  accent: 'bg-brand-accent-light text-brand-accent',
  amber: 'bg-amber-50 text-amber-600',
  violet: 'bg-violet-50 text-violet-600',
  gray: 'bg-gray-100 text-gray-600',
};

function Group({ title, children }) {
  return (
    <section className="mt-7">
      {title && <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-gray-400">{title}</h2>}
      <div className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-card">{children}</div>
    </section>
  );
}

function Row({ to, icon: Icon, tone = 'gray', label, hint, right }) {
  const body = (
    <>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${TONES[tone]}`}><Icon className="h-4.5 w-4.5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium text-ink">{label}</span>
        {hint && <span className="block truncate text-xs text-gray-500">{hint}</span>}
      </span>
      {right ?? <ChevronRight className="h-4.5 w-4.5 shrink-0 text-gray-300" />}
    </>
  );
  const cls = 'flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition active:bg-gray-100';
  return to ? <Link to={to} className={`${cls} hover:bg-gray-50`}>{body}</Link> : <div className={cls}>{body}</div>;
}

// "Profile" tab of the mobile app shell — account hub for every visitor (signed in or not).
export default function MobileProfile() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isGuest = user?.role === 'guest';
  const roleLabel = { guest: t('nav.guest'), owner: t('nav.owner'), superadmin: t('nav.superAdmin') }[user?.role];

  const handleLogout = async () => { await logout(); navigate('/'); };

  return (
    <div className="mx-auto max-w-lg px-4 pb-10 pt-6 animate-fade-up">
      <h1 className="px-1 font-display text-3xl font-semibold">{t('me.title')}</h1>

      {user ? (
        <Link to={isGuest ? '/account/profile' : user.role === 'owner' ? '/owner' : '/super-admin'}
          className="mt-5 flex items-center gap-4 rounded-3xl border border-gray-100 bg-white p-4 shadow-card transition active:scale-[0.99]">
          <Avatar user={user} className="h-16 w-16 text-xl" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lg font-semibold">{user.firstName} {user.lastName}</span>
            <span className="block truncate text-sm text-gray-500">{user.email}</span>
            {roleLabel && <span className="mt-1.5 inline-block rounded-full bg-brand-light px-2 py-0.5 text-[11px] font-bold text-brand">{roleLabel}</span>}
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-gray-300" />
        </Link>
      ) : (
        <div className="relative mt-5 overflow-hidden rounded-3xl bg-ink p-6 text-white shadow-float">
          <Sparkles className="absolute -right-3 -top-3 h-24 w-24 text-white/5" />
          <h2 className="text-xl font-semibold">{t('me.loginTitle')}</h2>
          <p className="mt-1.5 text-sm text-white/70">{t('me.loginText')}</p>
          <Link to="/login" className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-brand-accent py-3 text-sm font-semibold text-white transition active:scale-[0.98]">
            <LogIn className="h-4 w-4" />{t('nav.signIn')}
          </Link>
          <p className="mt-4 text-center text-sm text-white/70">
            {t('me.noAccount')} <Link to="/signup" className="font-semibold text-white underline underline-offset-4">{t('nav.register')}</Link>
          </p>
        </div>
      )}

      {isGuest && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Link to="/account/bookings" className="rounded-2xl border border-gray-100 bg-white p-4 shadow-card transition active:scale-[0.98]">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${TONES.brand}`}><Luggage className="h-5 w-5" /></span>
            <span className="mt-3 block font-semibold">{t('account.trips')}</span>
            <span className="block text-xs text-gray-500">{t('me.tripsHint')}</span>
          </Link>
          <Link to="/search" className="rounded-2xl border border-gray-100 bg-white p-4 shadow-card transition active:scale-[0.98]">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${TONES.accent}`}><Search className="h-5 w-5" /></span>
            <span className="mt-3 block font-semibold">{t('me.findStay')}</span>
            <span className="block text-xs text-gray-500">{t('me.findStayHint')}</span>
          </Link>
        </div>
      )}

      {isGuest && (
        <Group title={t('me.account')}>
          <Row to="/account/profile" icon={UserRound} tone="amber" label={t('account.personal')} hint={t('me.personalHint')} />
          <Row to="/account/profile#security" icon={KeyRound} tone="violet" label={t('me.security')} hint={t('me.securityHint')} />
        </Group>
      )}

      {user?.role === 'owner' && (
        <Group title={t('me.hosting')}>
          <Row to="/owner" icon={LayoutDashboard} tone="brand" label={t('nav.ownerDashboard')} />
        </Group>
      )}
      {user?.role === 'superadmin' && (
        <Group title={t('me.admin')}>
          <Row to="/super-admin" icon={ShieldCheck} tone="violet" label={t('nav.superAdmin')} />
        </Group>
      )}

      <Group title={t('me.settings')}>
        <Row icon={Languages} tone="brand" label={t('common.language')} right={<LanguageSwitcher variant="pill" />} />
      </Group>

      {!user && (
        <Group title={t('me.hosting')}>
          <Row to="/signup?type=owner" icon={Building2} tone="accent" label={t('nav.listProperty')} hint={t('me.listHint')} />
        </Group>
      )}

      <Group title={t('me.legal')}>
        <Row to="/terms" icon={FileText} label={t('me.terms')} />
        <Row to="/privacy" icon={Lock} label={t('me.privacy')} />
      </Group>

      {user && (
        <button onClick={handleLogout}
          className="mt-7 flex w-full items-center justify-center gap-2 rounded-2xl border border-red-100 bg-red-50 py-3.5 text-sm font-semibold text-red-600 transition active:scale-[0.98]">
          <LogOut className="h-4 w-4" />{t('nav.logout')}
        </button>
      )}

      <p className="mt-8 text-center text-xs text-gray-400">domia · {t('me.tagline')}</p>
    </div>
  );
}
