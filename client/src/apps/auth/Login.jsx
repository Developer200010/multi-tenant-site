import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation, Trans } from 'react-i18next';
import { Mail, UserPlus, Building2, LogIn } from 'lucide-react';
import AuthCard, { OrDivider, pillPrimary, pillOutline } from './AuthCard';
import { Button, Input, PasswordInput } from '../../components/ui';
import { useAuth } from '../../store/AuthContext';
import { getErrorMessage, getFieldErrors } from '../../services/api';

export default function Login() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const location = useLocation(); // keeps "come back to the booking" when switching to sign-up
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  // Redirect after success is handled by the <GuestOnly> route guard.
  const submit = async (e) => {
    e.preventDefault();
    setErrors({});
    setFormError('');
    setLoading(true);
    try {
      await login({ ...form, remember: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
      setLoading(false);
    }
  };

  return (
    <AuthCard
      variant="guest"
      icon={LogIn}
      title={t('auth.login.title')}
      subtitle={t('auth.login.subtitle')}
      footer={(
        <Trans i18nKey="auth.legalNotice" components={{
          terms: <Link to="/terms?from=login" className="font-semibold text-brand hover:underline" />,
          privacy: <Link to="/privacy?from=login" className="font-semibold text-brand hover:underline" />,
        }} />
      )}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {formError && <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>}
        <Input label={t('auth.email')} type="email" autoComplete="email" leftIcon={Mail} value={form.email} onChange={set('email')} error={errors.email} placeholder="name@example.com" required autoFocus />
        <div>
          <PasswordInput label={t('auth.password')} autoComplete="current-password" value={form.password} onChange={set('password')} error={errors.password} required />
          <div className="mt-2 text-right">
            <Link to="/forgot-password" className="text-xs font-semibold text-brand hover:underline">{t('auth.login.forgot')}</Link>
          </div>
        </div>
        <Button type="submit" size="lg" loading={loading} className={pillPrimary}>{t('auth.login.submit')}</Button>
      </form>

      <OrDivider />

      <div className="space-y-3">
        <Link to="/signup?type=guest" state={location.state} className={pillOutline}><UserPlus className="h-4 w-4" /> {t('auth.login.signupLink')}</Link>
        <Link to="/signup?type=owner" className={pillOutline}><Building2 className="h-4 w-4" /> {t('nav.listProperty')}</Link>
      </div>
    </AuthCard>
  );
}
