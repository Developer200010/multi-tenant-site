import { useTranslation } from 'react-i18next';
import { Card } from './ui';

// Temporary screen for routes that later steps will build.
export default function Placeholder({ titleKey }) {
  const { t } = useTranslation();
  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold">{t(titleKey)}</h1>
      <Card><p className="text-gray-500">{t('placeholder')}</p></Card>
    </div>
  );
}
