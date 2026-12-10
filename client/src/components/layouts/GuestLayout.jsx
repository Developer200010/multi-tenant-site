import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';
import { useAuth } from '../../store/AuthContext';
import Logo from '../Logo';
import LanguageSwitcher from '../LanguageSwitcher';
import UserMenu from '../UserMenu';
import Footer from '../Footer';
import MobileTabBar from '../MobileTabBar';

const navCls = ({ isActive }) =>
  `rounded-full px-4 py-1.5 text-sm font-semibold transition ${isActive ? 'bg-white text-ink shadow-sm' : 'text-white/75 hover:bg-white/10 hover:text-white'}`;

export default function GuestLayout() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  // App-style screens (profile hub + everything under it: trips, booking detail, personal info): no site footer on phones
  const isProfileHub = pathname === '/me' || pathname.startsWith('/account');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-white pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-0">
      {/* Floating pill navbar — sits on the page, glides over content on scroll */}
      {/* On the home page the header floats over the hero image instead of pushing it down */}
      <header className={`${isHome ? 'fixed inset-x-0' : 'sticky'} top-0 z-40 px-3 pt-3 sm:px-6 lg:px-8`}>
        <nav
          className={`mx-auto grid max-w-7xl grid-cols-[1fr_auto] items-center gap-3 rounded-full border py-2 pl-5 pr-2 backdrop-blur-xl transition-all duration-300 md:grid-cols-[1fr_auto_1fr]
            ${scrolled ? 'border-gray-200/80 bg-white/80 shadow-float' : 'border-gray-100 bg-white/95 shadow-card'}`}
        >
          <div className="flex items-center"><Logo /></div>

          <div className="hidden items-center gap-1 rounded-full bg-ink p-1 shadow-card ring-1 ring-black/5 md:flex">
            <NavLink to="/search" className={navCls}>{t('nav.explore')}</NavLink>
            <NavLink to="/storefronts" className={navCls}>{t('sf.nav')}</NavLink>
          </div>

          <div className="flex items-center justify-end gap-2">
            {/* Phones: language + account live in the bottom bar's Profile tab */}
            <div className="hidden md:block"><LanguageSwitcher variant="pill" /></div>
            {!user && (
              <Link
                to="/signup?type=owner"
                className="group hidden items-center gap-1.5 rounded-full bg-brand-accent px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:brightness-95 hover:shadow-md lg:inline-flex"
              >
                {t('nav.listProperty')}
                <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            )}
            <div className="hidden md:block"><UserMenu /></div>
          </div>
        </nav>
      </header>
      <main className={`flex-1 ${isHome ? '' : 'pt-3'}`}>
        <Outlet />
      </main>
      {isProfileHub ? <div className="hidden md:block"><Footer /></div> : <Footer />}
      <MobileTabBar />
    </div>
  );
}
