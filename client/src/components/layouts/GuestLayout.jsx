import { Link, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../store/AuthContext';
import Logo from '../Logo';
import LanguageSwitcher from '../LanguageSwitcher';
import UserMenu from '../UserMenu';
import Footer from '../Footer';

export default function GuestLayout() {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="sticky top-0 z-40 border-b border-gray-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Logo />
          <div className="flex items-center gap-2 sm:gap-3">
            <Link to="/storefronts" className="hidden rounded-full px-4 py-2 text-sm font-semibold text-ink hover:bg-gray-100 lg:block">
              {t('sf.nav')}
            </Link>
            {!user && (
              <Link
                to="/signup?type=owner"
                className="hidden rounded-full px-4 py-2 text-sm font-semibold text-ink hover:bg-gray-100 md:block"
              >
                {t('nav.listProperty')}
              </Link>
            )}
            <LanguageSwitcher className="hidden sm:inline-flex" />
            <UserMenu />
          </div>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
