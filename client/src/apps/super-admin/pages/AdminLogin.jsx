import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, Mail, Lock, ArrowLeft } from 'lucide-react';
import { Button, Input, PasswordInput, PageLoader } from '../../../components/ui';
import Logo from '../../../components/Logo';
import LanguageSwitcher from '../../../components/LanguageSwitcher';
import { useAuth } from '../../../store/AuthContext';
import { authApi, homeFor } from '../../../services/auth';
import { getErrorMessage, getFieldErrors, setAccessToken } from '../../../services/api';

// Dedicated Super Admin sign-in. Only accounts with the superadmin role get through.
export default function AdminLogin() {
  const { t } = useTranslation();
  const { user, tenant, ready, login, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!ready) return <PageLoader />;
  if (user?.role === 'superadmin') return <Navigate to={location.state?.from || '/super-admin'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setErrors({});
    setFormError('');
    setLoading(true);
    try {
      // Check the role before keeping the session, so owners/guests aren't logged in here
      const session = await authApi.login({ ...form, remember: false });
      if (session.user.role !== 'superadmin') {
        setAccessToken(null);
        await authApi.logout().catch(() => {});
        setFormError(t('adminLogin.notAdmin'));
        setLoading(false);
        return;
      }
      await login({ ...form, remember: false });
      navigate(location.state?.from || '/super-admin', { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-ink">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-brand/60 blur-3xl" />
        <div className="absolute -bottom-40 right-0 h-96 w-96 rounded-full bg-brand-accent/25 blur-3xl" />
      </div>

      <header className="relative flex items-center justify-between px-6 py-5">
        <Logo light />
        <LanguageSwitcher className="border-white/20 [&_button:not([aria-pressed=true])]:text-white/70" />
      </header>

      <main className="relative flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-md animate-fade-up rounded-3xl bg-white p-8 shadow-2xl sm:p-10">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-white shadow-float">
            <ShieldCheck className="h-7 w-7" />
          </span>
          <p className="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-brand-accent">{t('adminLogin.eyebrow')}</p>
          <h1 className="mt-2 font-display text-3xl font-semibold">{t('adminLogin.title')}</h1>
          <p className="mt-2 text-sm text-gray-600">{t('adminLogin.subtitle')}</p>

          {user && user.role !== 'superadmin' && (
            <div className="mt-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {t('adminLogin.signedInAs', { email: user.email })}{' '}
              <button onClick={logout} className="font-semibold underline">{t('nav.logout')}</button>
              {' · '}
              <Link to={homeFor(user, tenant)} className="font-semibold underline">{t('adminLogin.goBack')}</Link>
            </div>
          )}

          <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
            {formError && <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>}
            <Input label={t('auth.email')} type="email" autoComplete="username" leftIcon={Mail} value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} error={errors.email} autoFocus />
            <PasswordInput label={t('auth.password')} autoComplete="current-password" value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} error={errors.password} />
            <Button type="submit" size="lg" loading={loading} className="w-full">
              <Lock className="h-4 w-4" /> {t('adminLogin.submit')}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-gray-500">{t('adminLogin.restricted')}</p>
          <Link to="/" className="mt-4 flex items-center justify-center gap-1.5 text-sm font-medium text-gray-500 hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> {t('adminLogin.backToSite')}
          </Link>
        </div>
      </main>
    </div>
  );
}
