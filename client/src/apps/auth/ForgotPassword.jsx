import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, MailCheck, ArrowLeft } from 'lucide-react';
import AuthCard, { pillPrimary } from './AuthCard';
import { Button, Input } from '../../components/ui';
import { authApi } from '../../services/auth';
import { getErrorMessage, getFieldErrors } from '../../services/api';

export default function ForgotPassword() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(getFieldErrors(err).email || getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard variant="guest">
      <Link to="/login" className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> {t('auth.forgot.backToLogin')}
      </Link>
      {sent ? (
        <div className="text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-light text-brand"><MailCheck className="h-8 w-8" /></span>
          <h1 className="mt-6 text-2xl font-semibold tracking-tight">{t('auth.forgot.sentTitle')}</h1>
          <p className="mt-3 text-gray-600">{t('auth.forgot.sentText', { email })}</p>
          {import.meta.env.DEV && <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-800">{t('auth.forgot.devNote')}</p>}
        </div>
      ) : (
        <>
          <h1 className="text-center text-2xl font-semibold tracking-tight sm:text-[26px]">{t('auth.forgot.title')}</h1>
          <p className="mt-2 text-center text-sm text-gray-500">{t('auth.forgot.subtitle')}</p>
          <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
            <Input label={t('auth.email')} type="email" leftIcon={Mail} value={email} onChange={(e) => setEmail(e.target.value)} error={error} autoFocus />
            <Button type="submit" size="lg" loading={loading} className={pillPrimary}>{t('auth.forgot.submit')}</Button>
          </form>
        </>
      )}
    </AuthCard>
  );
}
