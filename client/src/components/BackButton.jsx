import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronLeft } from 'lucide-react';

// Goes back to wherever the user came from inside the app; if the page was opened directly
// (no in-app history, e.g. a shared link or refresh), falls back to `fallback`.
export function useGoBack(fallback = '/') {
  const navigate = useNavigate();
  return () => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate(fallback, { replace: true });
  };
}

export default function BackButton({ fallback = '/', className = '' }) {
  const { t } = useTranslation();
  const goBack = useGoBack(fallback);
  return (
    <button type="button" onClick={goBack} aria-label={t('common.back')}
      className={`-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink transition hover:bg-gray-100 active:bg-gray-200 ${className}`}>
      <ChevronLeft className="h-6 w-6" />
    </button>
  );
}
