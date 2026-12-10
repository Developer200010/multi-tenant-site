import { useTranslation } from 'react-i18next';
import { useAuth } from '../store/AuthContext';

export default function LanguageSwitcher({ className = '', variant }) {
  const { i18n, t } = useTranslation();
  const { user, updateMe } = useAuth();
  const current = i18n.resolvedLanguage;

  const change = (lng) => {
    i18n.changeLanguage(lng);
    // Remember the choice on the account so it follows the user across devices
    if (user && user.language !== lng) updateMe({ language: lng }).catch(() => {});
  };

  if (variant === 'pill') {
    return (
      <div className={`inline-flex items-center rounded-full bg-gray-100 p-1 text-xs ${className}`} role="group" aria-label={t('common.language')}>
        {['it', 'en'].map((lng) => (
          <button key={lng} onClick={() => change(lng)} aria-pressed={current === lng}
            className={`rounded-full px-2.5 py-1 font-bold uppercase transition ${current === lng ? 'bg-white text-ink shadow-sm' : 'text-gray-500 hover:text-ink'}`}>
            {lng}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className={`inline-flex rounded-lg border border-gray-300 text-xs ${className}`} aria-label={t('common.language')}>
      {['it', 'en'].map((lng) => (
        <button
          key={lng}
          onClick={() => change(lng)}
          aria-pressed={current === lng}
          className={`px-2.5 py-1 uppercase first:rounded-l-lg last:rounded-r-lg ${
            current === lng ? 'bg-brand text-white' : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          {lng}
        </button>
      ))}
    </div>
  );
}
