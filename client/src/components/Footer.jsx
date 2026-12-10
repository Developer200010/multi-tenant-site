import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Logo from './Logo';
import LanguageSwitcher from './LanguageSwitcher';
import DigitalHeroesCredit from './DigitalHeroesCredit';

const columns = [
  { key: 'guests', links: [['search', '/search'], ['storefronts', '/storefronts'], ['myBookings', '/my-bookings'], ['help', '/#how-it-works']] },
  { key: 'hosts', links: [['listProperty', '/signup?type=owner'], ['plans', '/signup?type=owner'], ['ownerLogin', '/login']] },
  { key: 'company', links: [['about', '/'], ['contact', '/'], ['privacy', '/privacy?from=footer'], ['terms', '/terms?from=footer']] },
];

export default function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="border-t border-gray-200 bg-sand">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-gray-600">{t('footer.tagline')}</p>
        </div>
        {columns.map((col) => (
          <div key={col.key}>
            <h4 className="mb-3 text-sm font-semibold">{t(`footer.${col.key}`)}</h4>
            <ul className="space-y-2.5">
              {col.links.map(([key, to]) => (
                <li key={key}>
                  <Link to={to} className="text-sm text-gray-600 hover:text-brand hover:underline">{t(`footer.links.${key}`)}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-gray-200">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-gray-500 sm:flex-row sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} Domia Solution · Cagliari, Italia</span>
          <LanguageSwitcher />
        </div>
      </div>
      <DigitalHeroesCredit tone="light" />
    </footer>
  );
}
