import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { UserRound, KeyRound, Mail } from 'lucide-react';
import { Button, Input, PasswordInput, PhoneInput, Select, useToast } from '../../../components/ui';
import { useAuth } from '../../../store/AuthContext';
import { authApi } from '../../../services/auth';
import { setAccessToken, getErrorMessage, getFieldErrors } from '../../../services/api';

function Panel({ id, icon: Icon, title, text, children }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-3xl border border-gray-100 bg-white p-5 shadow-card sm:border-gray-200 sm:p-7 sm:shadow-none">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand"><Icon className="h-5 w-5" /></span>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold leading-tight">{title}</h2>
          {text && <p className="mt-1 text-sm text-gray-500">{text}</p>}
        </div>
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

// Full-width action on phones, right-aligned from sm up
const actionsCls = 'flex sm:justify-end [&>*]:w-full sm:[&>*]:w-auto';

const splitPhone = (e164) => {
  const parsed = e164 ? parsePhoneNumberFromString(e164) : null;
  return parsed ? { country: parsed.country || 'IT', number: parsed.formatNational() } : { country: 'IT', number: '' };
};

export default function Profile() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { user, updateMe } = useAuth();
  const [form, setForm] = useState({ firstName: user.firstName, lastName: user.lastName, language: user.language || 'it', phone: splitPhone(user.phone) });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwErrors, setPwErrors] = useState({});
  const [pwSaving, setPwSaving] = useState(false);

  // Deep link from the mobile profile hub: /account/profile#security
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash]);

  const dirty =form.firstName !== user.firstName || form.lastName !== user.lastName || form.language !== (user.language || 'it')
    || form.phone.number !== splitPhone(user.phone).number || form.phone.country !== splitPhone(user.phone).country;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      await updateMe({
        firstName: form.firstName, lastName: form.lastName, language: form.language,
        phone: form.phone.number.trim(), ...(form.phone.number.trim() && { phoneCountry: form.phone.country }),
      });
      if (form.language !== i18n.resolvedLanguage) i18n.changeLanguage(form.language);
      toast(t('account.profileSaved'), 'success');
    } catch (err) {
      setErrors({ ...getFieldErrors(err), _: getErrorMessage(err) });
    } finally { setSaving(false); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) { setPwErrors({ confirm: t('account.passwordMismatch') }); return; }
    setPwSaving(true);
    setPwErrors({});
    try {
      const session = await authApi.changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      setAccessToken(session.accessToken); // other devices are signed out; this one stays in
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      toast(t('account.passwordChanged'), 'success');
    } catch (err) {
      setPwErrors({ ...getFieldErrors(err), _: getErrorMessage(err) });
    } finally { setPwSaving(false); }
  };

  return (
    <div className="grid max-w-4xl gap-6 animate-fade-up">
      <Panel icon={UserRound} title={t('account.personal')} text={t('account.personalText')}>
        <form onSubmit={save} className="space-y-4" noValidate>
          {errors._ && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errors._}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('auth.firstName')} autoComplete="given-name" value={form.firstName} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} error={errors.firstName} />
            <Input label={t('auth.lastName')} autoComplete="family-name" value={form.lastName} onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} error={errors.lastName} />
            <Input label={t('auth.email')} value={user.email} disabled leftIcon={Mail} hint={t('account.emailFixed')} />
            <PhoneInput label={t('auth.phone')} value={form.phone} onChange={(v) => setForm((f) => ({ ...f, phone: v }))} error={errors.phone || errors.phoneCountry} hint={t('account.phoneHint')} />
            <Select label={t('common.language')} value={form.language} onChange={(e) => setForm((f) => ({ ...f, language: e.target.value }))}
              options={[{ value: 'it', label: 'Italiano' }, { value: 'en', label: 'English' }]} />
          </div>
          <div className={actionsCls}><Button type="submit" loading={saving} disabled={!dirty}>{t('common.save')}</Button></div>
        </form>
      </Panel>

      <Panel id="security" icon={KeyRound} title={t('account.security')} text={t('account.securityText')}>
        <form onSubmit={changePassword} className="space-y-4" noValidate>
          {pwErrors._ && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{pwErrors._}</p>}
          <div className="grid gap-4 sm:grid-cols-3">
            <PasswordInput label={t('account.currentPassword')} autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw((p) => ({ ...p, currentPassword: e.target.value }))} error={pwErrors.currentPassword} />
            <PasswordInput label={t('account.newPassword')} autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw((p) => ({ ...p, newPassword: e.target.value }))} error={pwErrors.newPassword} />
            <PasswordInput label={t('account.confirmPassword')} autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))} error={pwErrors.confirm} />
          </div>
          <div className={actionsCls}><Button type="submit" variant="secondary" loading={pwSaving} disabled={!pw.currentPassword || !pw.newPassword}>{t('account.changePassword')}</Button></div>
        </form>
      </Panel>
    </div>
  );
}
