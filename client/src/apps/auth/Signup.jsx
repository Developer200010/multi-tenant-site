import { useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation, Trans } from 'react-i18next';
import { Luggage, Building2, ArrowLeft, ArrowRight, Mail, Home, Check, Loader2, CircleCheck, UserPlus } from 'lucide-react';
import AuthCard, { OrDivider, pillPrimary, pillOutline } from './AuthCard';
import { Button, Input, PasswordInput, PhoneInput } from '../../components/ui';
import { useAuth } from '../../store/AuthContext';
import { authApi } from '../../services/auth';
import { getErrorMessage, getFieldErrors } from '../../services/api';
import OnboardingSteps from '../owner/onboarding/OnboardingSteps';
import {
  validateName, validateEmail, validatePassword, validatePropertyName, validatePhone, defaultPhoneCountry,
} from '../../utils/validation';
import { getVisitorId } from '../../utils/visitor';

const slugPreview = (name) =>
  name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

function TypeCard({ icon: Icon, title, text, points, onClick, accent }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full rounded-2xl border border-gray-300 p-4 text-left transition hover:border-brand hover:bg-brand-light/40 hover:shadow-card sm:p-5"
    >
      <div className="flex items-start gap-4">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${accent ? 'bg-brand-accent-light text-brand-accent' : 'bg-brand-light text-brand'}`}>
          <Icon className="h-6 w-6" />
        </span>
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">{title}</h3>
            <ArrowRight className="h-4 w-4 text-gray-400 transition group-hover:translate-x-1 group-hover:text-brand" />
          </div>
          <p className="mt-1 text-sm text-gray-600">{text}</p>
          <ul className="mt-3 space-y-1">
            {points.map((p) => (
              <li key={p} className="flex items-center gap-2 text-xs text-gray-500"><Check className="h-3.5 w-3.5 text-brand" />{p}</li>
            ))}
          </ul>
        </div>
      </div>
    </button>
  );
}

export default function Signup() {
  const { t, i18n } = useTranslation();
  const { registerGuest, registerOwner } = useAuth();
  const [params, setParams] = useSearchParams();
  const location = useLocation(); // carries "return to my booking" through login/sign-up
  const type = ['guest', 'owner'].includes(params.get('type')) ? params.get('type') : null;
  const isOwner = type === 'owner';

  const [form, setForm] = useState(() => ({
    firstName: '', lastName: '', email: '', password: '', propertyName: '', terms: false,
    phone: { country: defaultPhoneCountry(i18n.resolvedLanguage), number: '' },
  }));
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  // Live "already registered" checks: { email: 'checking' | 'ok' | 'taken', phone: ... }
  const [avail, setAvail] = useState({});
  const checkSeq = useRef({ email: 0, phone: 0 });
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  // Rule per field → i18n key (or '')
  const rules = {
    propertyName: () => (isOwner ? validatePropertyName(form.propertyName) : ''),
    firstName: () => validateName(form.firstName),
    lastName: () => validateName(form.lastName),
    email: () => validateEmail(form.email),
    phone: () => (isOwner ? validatePhone(form.phone) : ''),
    password: () => validatePassword(form.password),
    terms: () => (form.terms ? '' : 'terms'),
  };
  const message = (key) => (key ? t(`validation.${key}`, { country: countryName(form.phone.country) }) : '');
  const countryName = (code) => {
    try { return new Intl.DisplayNames([i18n.resolvedLanguage || 'en'], { type: 'region' }).of(code); } catch { return code; }
  };
  const errorFor = (field) => {
    if (errors[field]) return errors[field];
    if (avail[field] === 'taken') return t(`validation.${field}Taken`);
    return '';
  };

  const runCheck = async (field) => {
    const seq = ++checkSeq.current[field];
    setAvail((a) => ({ ...a, [field]: 'checking' }));
    try {
      const body = field === 'email'
        ? { email: form.email.trim() }
        : { phone: form.phone.number, phoneCountry: form.phone.country };
      const res = await authApi.checkAvailability(body);
      if (seq !== checkSeq.current[field]) return; // a newer check is running
      setAvail((a) => ({ ...a, [field]: res[field] === false ? 'taken' : 'ok' }));
    } catch {
      if (seq === checkSeq.current[field]) setAvail((a) => ({ ...a, [field]: undefined }));
    }
  };

  const blur = (field) => () => {
    setTouched((tc) => ({ ...tc, [field]: true }));
    const key = rules[field]();
    setErrors((er) => ({ ...er, [field]: message(key) }));
    if (!key && (field === 'email' || (field === 'phone' && isOwner))) runCheck(field);
  };

  const update = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (field === 'email' || field === 'phone') setAvail((a) => ({ ...a, [field]: undefined }));
    // Once a field was visited, re-validate as the user types so errors clear immediately
    if (touched[field] || errors[field]) {
      const next = { ...form, [field]: value };
      const key = {
        propertyName: () => validatePropertyName(next.propertyName),
        firstName: () => validateName(next.firstName),
        lastName: () => validateName(next.lastName),
        email: () => validateEmail(next.email),
        phone: () => validatePhone(next.phone),
        password: () => validatePassword(next.password),
        terms: () => (next.terms ? '' : 'terms'),
      }[field]();
      setErrors((er) => ({ ...er, [field]: key ? t(`validation.${key}`, { country: countryName(next.phone.country) }) : '' }));
    }
  };
  const set = (field) => (e) => update(field, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
  const chooseType = (tp) => { setParams(tp ? { type: tp } : {}, { state: location.state }); setErrors({}); setTouched({}); setFormError(''); };

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    const next = {};
    for (const field of Object.keys(rules)) next[field] = message(rules[field]());
    setErrors(next);
    setTouched(Object.fromEntries(Object.keys(rules).map((k) => [k, true])));
    const firstInvalid = Object.keys(rules).find((k) => next[k] || avail[k] === 'taken');
    if (firstInvalid) {
      document.querySelector(`[data-field="${firstInvalid}"] input`)?.focus();
      return;
    }

    setLoading(true);
    const body = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      password: form.password,
      language: i18n.resolvedLanguage === 'en' ? 'en' : 'it',
      acceptTerms: true,
      visitorId: getVisitorId(),
    };
    try {
      // On success the <GuestOnly> guard redirects (owners → plan selection).
      if (isOwner) {
        await registerOwner({ ...body, propertyName: form.propertyName.trim(), phone: form.phone.number, phoneCountry: form.phone.country });
      } else {
        await registerGuest(body);
      }
    } catch (err) {
      const fe = getFieldErrors(err);
      setErrors((er) => ({ ...er, ...fe }));
      if (fe.email) setAvail((a) => ({ ...a, email: undefined }));
      if (fe.phone) setAvail((a) => ({ ...a, phone: undefined }));
      setFormError(Object.keys(fe).length ? t('validation.fixErrors') : getErrorMessage(err));
      setLoading(false);
    }
  };

  const statusIcon = (field) => {
    if (avail[field] === 'checking') return <Loader2 className="h-4 w-4 animate-spin text-gray-400" />;
    if (avail[field] === 'ok' && !errors[field]) return <CircleCheck className="h-4 w-4 text-green-600" />;
    return null;
  };
  const legalLink = (path) => `${path}?from=${isOwner ? 'signup-owner' : 'signup-guest'}`;

  // Step 1: choose account type
  if (!type) {
    return (
      <AuthCard
        variant="guest"
        icon={UserPlus}
        title={t('auth.signup.chooseTitle')}
        subtitle={t('auth.signup.chooseSubtitle')}
        footer={<>{t('auth.signup.haveAccount')}{' '}<Link to="/login" state={location.state} className="font-semibold text-brand hover:underline">{t('nav.login')}</Link></>}
      >
        <div className="space-y-3">
          <TypeCard
            icon={Luggage}
            title={t('auth.signup.guestCard.title')}
            text={t('auth.signup.guestCard.text')}
            points={t('auth.signup.guestCard.points', { returnObjects: true })}
            onClick={() => chooseType('guest')}
          />
          <TypeCard
            accent
            icon={Building2}
            title={t('auth.signup.ownerCard.title')}
            text={t('auth.signup.ownerCard.text')}
            points={t('auth.signup.ownerCard.points', { returnObjects: true })}
            onClick={() => chooseType('owner')}
          />
        </div>
      </AuthCard>
    );
  }

  // Step 2: details form
  const slug = slugPreview(form.propertyName);
  return (
    <AuthCard
      variant={type}
      footer={<>{t('auth.signup.haveAccount')}{' '}<Link to="/login" state={location.state} className="font-semibold text-brand hover:underline">{t('nav.login')}</Link></>}
    >
      <button onClick={() => chooseType(null)} className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> {t('common.back')}
      </button>
      {isOwner && <OnboardingSteps current={0} className="mb-6" />}
      <h1 className="text-center text-2xl font-semibold tracking-tight sm:text-[26px]">{t(isOwner ? 'auth.signup.ownerTitle' : 'auth.signup.guestTitle')}</h1>
      <p className="mt-2 text-center text-sm text-gray-500">{t(isOwner ? 'auth.signup.ownerSubtitle' : 'auth.signup.guestSubtitle')}</p>

      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        {formError && <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>}

        {isOwner && (
          <div data-field="propertyName">
            <Input
              label={t('auth.propertyName')}
              leftIcon={Home}
              value={form.propertyName}
              onChange={set('propertyName')}
              onBlur={blur('propertyName')}
              error={errorFor('propertyName')}
              maxLength={120}
              placeholder={t('auth.propertyNamePlaceholder')}
              hint={slug ? t('auth.pageUrlHint', { url: `domia.app/p/${slug}` }) : undefined}
              autoFocus
            />
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div data-field="firstName">
            <Input label={t('auth.firstName')} autoComplete="given-name" maxLength={60} value={form.firstName}
              onChange={set('firstName')} onBlur={blur('firstName')} error={errorFor('firstName')} autoFocus={!isOwner} />
          </div>
          <div data-field="lastName">
            <Input label={t('auth.lastName')} autoComplete="family-name" maxLength={60} value={form.lastName}
              onChange={set('lastName')} onBlur={blur('lastName')} error={errorFor('lastName')} />
          </div>
        </div>
        <div data-field="email">
          <Input label={t('auth.email')} type="email" autoComplete="email" leftIcon={Mail} maxLength={254} value={form.email}
            onChange={set('email')} onBlur={blur('email')} error={errorFor('email')} rightSlot={statusIcon('email')}
            placeholder="name@example.com" />
        </div>
        {isOwner && (
          <div data-field="phone">
            <PhoneInput
              label={t('auth.phone')}
              value={form.phone}
              onChange={(v) => update('phone', v)}
              onBlur={blur('phone')}
              error={errorFor('phone')}
              hint={avail.phone === 'checking' ? t('validation.checking') : avail.phone === 'ok' && !errors.phone ? t('validation.phoneOk') : t('phone.hint')}
            />
          </div>
        )}
        <div data-field="password">
          <PasswordInput
            label={t('auth.password')}
            autoComplete="new-password"
            value={form.password}
            onChange={set('password')}
            onBlur={blur('password')}
            error={errorFor('password')}
            hint={t('auth.passwordHint')}
            maxLength={128}
            showStrength
          />
        </div>
        <div data-field="terms">
          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-gray-600">
            <input type="checkbox" checked={form.terms} onChange={set('terms')} className="mt-0.5 h-4 w-4 rounded accent-brand" aria-invalid={!!errors.terms} />
            <span>
              <Trans
                i18nKey="auth.signup.termsAgree"
                components={{
                  terms: <Link to={legalLink('/terms')} target="_blank" rel="noopener" className="font-semibold text-brand underline-offset-2 hover:underline" />,
                  privacy: <Link to={legalLink('/privacy')} target="_blank" rel="noopener" className="font-semibold text-brand underline-offset-2 hover:underline" />,
                }}
              />
            </span>
          </label>
          {errorFor('terms') && <p className="mt-1.5 text-xs text-red-600">{errorFor('terms')}</p>}
        </div>
        <Button type="submit" size="lg" loading={loading} variant={isOwner ? 'accent' : 'primary'} className={pillPrimary}>
          {t(isOwner ? 'auth.signup.ownerSubmit' : 'auth.signup.guestSubmit')}
          {isOwner && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>

      {!isOwner && (
        <>
          <OrDivider />
          <button type="button" onClick={() => chooseType('owner')} className={pillOutline}><Building2 className="h-4 w-4" /> {t('nav.listProperty')}</button>
        </>
      )}
    </AuthCard>
  );
}
