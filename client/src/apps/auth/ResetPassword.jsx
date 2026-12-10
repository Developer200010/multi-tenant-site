import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AuthCard, { pillPrimary } from './AuthCard';
import { Button, PasswordInput, useToast } from '../../components/ui';
import { authApi } from '../../services/auth';
import { getErrorMessage, getFieldErrors } from '../../services/api';

export default function ResetPassword() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (password !== confirm) {
      setErrors({ confirm: t('auth.reset.mismatch') });
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      await authApi.resetPassword(token, password);
      toast(t('auth.reset.success'), 'success');
      navigate('/login', { replace: true });
    } catch (err) {
      const fields = getFieldErrors(err);
      setErrors({ password: fields.password, form: fields.password ? '' : getErrorMessage(err) });
      setLoading(false);
    }
  };

  return (
    <AuthCard variant="guest">
      <h1 className="text-center text-2xl font-semibold tracking-tight sm:text-[26px]">{t('auth.reset.title')}</h1>
      <p className="mt-2 text-center text-sm text-gray-500">{t('auth.reset.subtitle')}</p>
      {!token ? (
        <p className="mt-8 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {t('auth.reset.invalid')} <Link to="/forgot-password" className="font-semibold underline">{t('auth.reset.requestNew')}</Link>
        </p>
      ) : (
        <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
          {errors.form && (
            <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
              {errors.form} <Link to="/forgot-password" className="font-semibold underline">{t('auth.reset.requestNew')}</Link>
            </div>
          )}
          <PasswordInput label={t('auth.reset.newPassword')} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} hint={t('auth.passwordHint')} showStrength autoFocus />
          <PasswordInput label={t('auth.reset.confirm')} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
          <Button type="submit" size="lg" loading={loading} className={pillPrimary}>{t('auth.reset.submit')}</Button>
        </form>
      )}
    </AuthCard>
  );
}
