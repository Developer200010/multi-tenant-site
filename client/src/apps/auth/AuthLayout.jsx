import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Check, House } from 'lucide-react';
import Logo from '../../components/Logo';
import LanguageSwitcher from '../../components/LanguageSwitcher';
import { img } from '../../utils/format';
import { AUTH_IMAGES } from '../guest/data/showcase';

// Split screen: form on the left, photo + value points on the right (desktop).
// `width` widens the form column (e.g. onboarding plans/checkout); `actions` adds header buttons;
// `showHome` adds a "Back to home" button under the form (hidden inside the owner onboarding flow).
export default function AuthLayout({ variant = 'guest', width = 'max-w-md', actions = null, showHome = true, children }) {
  const { t } = useTranslation();
  const points = t(`authAside.${variant}.points`, { returnObjects: true });

  return (
    <div className="relative flex min-h-screen bg-white">
      {/* Language (+ actions) pinned to the top-right corner of the screen */}
      <div className="fixed right-4 top-4 z-30 flex items-center gap-2 rounded-2xl bg-white/90 p-1 shadow-card backdrop-blur sm:right-6 sm:top-6">
        <LanguageSwitcher />
        {actions}
      </div>

      <div className="flex flex-1 flex-col px-5 py-6 sm:px-10 lg:px-16">
        <div className="flex items-center">
          <Logo />
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className={`@container w-full ${width} animate-fade-up`}>
            {children}
            {showHome && (
              <div className="mt-6 border-t border-gray-100 pt-6 text-center">
                <Link to="/" className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:border-brand hover:bg-brand-light hover:text-brand">
                  <House className="h-4 w-4" /> {t('auth.backHome')}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      <aside className="sticky top-0 hidden h-screen w-[36%] max-w-xl shrink-0 self-start p-4 lg:block">
        <div className="relative h-full overflow-hidden rounded-4xl">
          <img key={variant} src={img(AUTH_IMAGES[variant], 1400)} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-linear-to-t from-brand-dark/90 via-brand-dark/30 to-transparent" />
          <div className="absolute bottom-0 p-8 text-white xl:p-10">
            <h2 className="max-w-md font-display text-3xl font-semibold leading-tight xl:text-4xl">{t(`authAside.${variant}.title`)}</h2>
            <ul className="mt-6 space-y-3">
              {Array.isArray(points) && points.map((p) => (
                <li key={p} className="flex items-center gap-3 text-white/90">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sun/90"><Check className="h-3.5 w-3.5 text-brand-dark" strokeWidth={3} /></span>
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>
    </div>
  );
}
