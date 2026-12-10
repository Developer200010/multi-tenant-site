import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Menu, CircleUserRound, LogOut, LayoutDashboard, CalendarCheck, Building2, ShieldCheck, LogIn, UserPlus, UserRound } from 'lucide-react';
import { useAuth } from '../store/AuthContext';

export function Avatar({ user, className = 'h-8 w-8 text-sm' }) {
  if (!user) return <CircleUserRound className={`${className} text-gray-500`} strokeWidth={1.5} />;
  const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase();
  return (
    <span className={`inline-flex items-center justify-center rounded-full bg-brand font-semibold text-white ${className}`}>
      {initials}
    </span>
  );
}

// Coloured icon tiles for the menu items
const TONES = {
  accent: 'bg-brand-accent-light text-brand-accent',
  brand: 'bg-brand-light text-brand',
  amber: 'bg-amber-50 text-amber-600',
  violet: 'bg-violet-50 text-violet-600',
  red: 'bg-red-50 text-red-600',
};

function Item({ to, onClick, icon: Icon, children, bold, tone = 'brand' }) {
  const cls = `group flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition hover:bg-gray-50 ${bold ? 'font-semibold text-ink' : 'text-gray-700'}`;
  const content = (
    <>
      {Icon && (
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition group-hover:scale-105 ${TONES[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
      )}
      {children}
    </>
  );
  return to
    ? <Link to={to} onClick={onClick} className={cls} role="menuitem">{content}</Link>
    : <button onClick={onClick} className={cls} role="menuitem">{content}</button>;
}

// Airbnb-style pill: ☰ + avatar, opens an account dropdown.
export default function UserMenu() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  const done = () => setOpen(false);
  const handleLogout = async () => { done(); await logout(); navigate('/'); };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2.5 rounded-full border border-gray-300 bg-white py-1.5 pl-3 pr-1.5 transition hover:shadow-md"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('nav.account')}
      >
        <Menu className="h-4 w-4 text-gray-700" />
        <Avatar user={user} />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-gray-100 bg-white py-2 shadow-float animate-fade-up">
          {user ? (
            <>
              <div className="border-b border-gray-100 px-4 pb-3 pt-1">
                <p className="font-semibold">{user.firstName} {user.lastName}</p>
                <p className="truncate text-xs text-gray-500">{user.email}</p>
              </div>
              {user.role === 'guest' && <Item to="/account/bookings" icon={CalendarCheck} tone="brand" onClick={done}>{t('nav.myBookings')}</Item>}
              {user.role === 'guest' && <Item to="/account/profile" icon={UserRound} tone="amber" onClick={done}>{t('account.profile')}</Item>}
              {user.role === 'owner' && <Item to="/owner" icon={LayoutDashboard} tone="brand" onClick={done}>{t('nav.ownerDashboard')}</Item>}
              {user.role === 'superadmin' && <Item to="/super-admin" icon={ShieldCheck} tone="violet" onClick={done}>{t('nav.superAdmin')}</Item>}
              <div className="my-1 border-t border-gray-100" />
              <Item onClick={handleLogout} icon={LogOut} tone="red">{t('nav.logout')}</Item>
            </>
          ) : (
            <>
              <Item to="/signup" icon={UserPlus} tone="accent" onClick={done} bold>{t('nav.register')}</Item>
              <Item to="/login" icon={LogIn} tone="brand" onClick={done}>{t('nav.signIn')}</Item>
              <div className="my-1 border-t border-gray-100" />
              <Item to="/signup?type=owner" icon={Building2} tone="amber" onClick={done}>{t('nav.listProperty')}</Item>
            </>
          )}
        </div>
      )}
    </div>
  );
}
