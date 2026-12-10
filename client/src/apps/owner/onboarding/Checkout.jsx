import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Lock, ArrowLeft, FlaskConical, CircleCheckBig, ArrowRight, CreditCard } from 'lucide-react';
import { Button, Input, PageLoader } from '../../../components/ui';
import { billingApi } from '../../../services/auth';
import { getErrorMessage, getFieldErrors } from '../../../services/api';
import { useAuth } from '../../../store/AuthContext';
import { formatMoney, formatDate } from '../../../utils/format';

const brandOf = (n) => (/^4/.test(n) ? 'VISA' : /^(5[1-5]|2[2-7])/.test(n) ? 'Mastercard' : /^3[47]/.test(n) ? 'AMEX' : '');
const formatNumber = (v) => v.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
const formatExpiry = (v) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

// Live card preview
function CardPreview({ number, name, expiry }) {
  const brand = brandOf(number.replace(/\s/g, ''));
  return (
    <div className="relative aspect-[1.6] w-full max-w-sm overflow-hidden rounded-2xl bg-linear-to-br from-brand via-brand-dark to-ink p-6 text-white shadow-float">
      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-sun/20 blur-2xl" />
      <div className="absolute -bottom-12 -left-6 h-40 w-40 rounded-full bg-brand-accent/30 blur-2xl" />
      <div className="relative flex h-full flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="h-8 w-11 rounded-md bg-linear-to-br from-yellow-200 to-yellow-500 opacity-90" />
          <span className="text-lg font-bold italic tracking-wide">{brand || <CreditCard className="h-6 w-6 opacity-70" />}</span>
        </div>
        <p className="font-mono text-xl tracking-[0.15em] sm:text-2xl">{number || '•••• •••• •••• ••••'}</p>
        <div className="flex justify-between text-xs uppercase">
          <span className="truncate pr-4 tracking-wider">{name || 'NOME COGNOME'}</span>
          <span className="tracking-wider">{expiry || 'MM/YY'}</span>
        </div>
      </div>
    </div>
  );
}

function Success({ tenant, payment, onContinue }) {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-lg animate-fade-up rounded-3xl bg-white p-8 text-center shadow-float sm:p-12">
      <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-50">
        <CircleCheckBig className="h-11 w-11 text-green-600" />
      </span>
      <h1 className="mt-6 font-display text-3xl font-semibold">{t('checkout.success.title')}</h1>
      <p className="mt-3 text-gray-600">{t('checkout.success.text', { name: tenant.name })}</p>
      <dl className="mt-8 space-y-2 rounded-2xl bg-sand p-5 text-left text-sm">
        <div className="flex justify-between"><dt className="text-gray-500">{t('checkout.plan')}</dt><dd className="font-semibold">{t(`plans.items.${tenant.subscription.plan}.name`)} · {t(`plans.${tenant.subscription.billingCycle}`)}</dd></div>
        <div className="flex justify-between"><dt className="text-gray-500">{t('checkout.success.paid')}</dt><dd className="font-semibold">{formatMoney(payment.amount, payment.currency, { decimals: 2 })}</dd></div>
        <div className="flex justify-between"><dt className="text-gray-500">{t('checkout.success.renews')}</dt><dd className="font-semibold">{formatDate(tenant.subscription.currentPeriodEnd)}</dd></div>
        <div className="flex justify-between"><dt className="text-gray-500">{t('checkout.success.reference')}</dt><dd className="font-mono text-xs">{payment.reference}</dd></div>
      </dl>
      <Button onClick={onContinue} size="lg" className="mt-8 w-full">
        {t('checkout.success.cta')} <ArrowRight className="h-4 w-4" />
      </Button>
    </div>
  );
}

export default function Checkout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, setTenant } = useAuth();
  const [params] = useSearchParams();
  const planId = params.get('plan');
  const cycle = params.get('cycle') === 'monthly' ? 'monthly' : 'yearly';

  const [plans, setPlans] = useState(null);
  const [card, setCard] = useState({ name: `${user.firstName} ${user.lastName}`, number: '', expiry: '', cvc: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => { billingApi.plans().then(setPlans).catch(() => navigate('/onboarding/plan')); }, [navigate]);

  // Apply the new tenant state (pending review / still active) only when leaving the receipt,
  // otherwise the onboarding guard would redirect before the receipt is shown.
  if (result) {
    const onContinue = () => {
      setTenant(result.tenant);
      navigate(result.tenant.status === 'active' ? '/owner' : '/onboarding/status');
    };
    return <Success {...result} onContinue={onContinue} />;
  }
  if (!plans) return <PageLoader />;
  const plan = plans.plans.find((p) => p.id === planId);
  if (!plan) return <Navigate to="/onboarding/plan" replace />;

  const amount = plan[cycle];
  const vat = Math.round(amount - amount / 1.22); // prices include 22% Italian VAT
  const set = (key, fmt = (v) => v) => (e) => setCard((c) => ({ ...c, [key]: fmt(e.target.value) }));

  const submit = async (e) => {
    e.preventDefault();
    setErrors({});
    setFormError('');
    const [mm, yy] = card.expiry.split('/');
    if (!mm || !yy || yy.length !== 2) {
      setErrors({ expiry: t('checkout.errors.expiry') });
      return;
    }
    setLoading(true);
    try {
      const res = await billingApi.checkout({
        plan: plan.id,
        billingCycle: cycle,
        card: { name: card.name, number: card.number, expMonth: Number(mm), expYear: 2000 + Number(yy), cvc: card.cvc },
      });
      setResult(res);
    } catch (err) {
      const f = getFieldErrors(err);
      setErrors({
        name: f['card.name'],
        number: f['card.number'],
        expiry: f['card.expMonth'] || f['card.expYear'],
        cvc: f['card.cvc'],
      });
      const code = f.code;
      setFormError(code ? t(`checkout.errors.${code}`, { defaultValue: getErrorMessage(err) }) : getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="animate-fade-up">
      <Link to="/onboarding/plan" className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> {t('checkout.changePlan')}
      </Link>
      <h1 className="font-display text-3xl font-semibold">{t('checkout.title')}</h1>

      <div className="mt-8 grid gap-6 @3xl:grid-cols-[1.3fr_1fr]">
        <form onSubmit={submit} className="rounded-3xl bg-white p-6 ring-1 ring-gray-200 sm:p-8" noValidate>
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <FlaskConical className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">{t('checkout.testMode.title')}</p>
              <p className="mt-0.5 text-amber-800">{t('checkout.testMode.text')}</p>
              <button type="button" onClick={() => setCard((c) => ({ ...c, number: '4242 4242 4242 4242', expiry: '12/30', cvc: '123' }))}
                className="mt-2 font-semibold underline underline-offset-2">
                {t('checkout.testMode.fill')}
              </button>
            </div>
          </div>

          <div className="mb-8 flex justify-center">
            <CardPreview number={card.number} name={card.name} expiry={card.expiry} />
          </div>

          {formError && <div role="alert" className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>}

          <div className="space-y-4">
            <Input label={t('checkout.cardName')} autoComplete="cc-name" value={card.name} onChange={set('name')} error={errors.name} />
            <Input label={t('checkout.cardNumber')} autoComplete="cc-number" inputMode="numeric" placeholder="1234 5678 9012 3456"
              value={card.number} onChange={set('number', formatNumber)} error={errors.number} />
            <div className="grid grid-cols-2 gap-4">
              <Input label={t('checkout.expiry')} autoComplete="cc-exp" inputMode="numeric" placeholder="MM/YY"
                value={card.expiry} onChange={set('expiry', formatExpiry)} error={errors.expiry} />
              <Input label="CVC" autoComplete="cc-csc" inputMode="numeric" placeholder="123"
                value={card.cvc} onChange={set('cvc', (v) => v.replace(/\D/g, '').slice(0, 4))} error={errors.cvc} />
            </div>
          </div>

          <Button type="submit" variant="accent" size="lg" loading={loading} className="mt-8 w-full">
            <Lock className="h-4 w-4" /> {t('checkout.pay', { amount: formatMoney(amount, plans.currency, { decimals: 2 }) })}
          </Button>
          <p className="mt-3 text-center text-xs text-gray-500">{t('checkout.secure')}</p>
        </form>

        {/* Order summary */}
        <aside className="h-fit rounded-3xl bg-sand p-6 ring-1 ring-gray-200 sm:p-8 @3xl:sticky @3xl:top-6">
          <h2 className="font-semibold">{t('checkout.summary')}</h2>
          <div className="mt-5 flex items-center justify-between rounded-2xl bg-brand-light p-4">
            <div>
              <p className="font-bold text-brand">{t(`plans.items.${plan.id}.name`)}</p>
              <p className="text-xs text-gray-600">{t(`plans.${cycle}`)}</p>
            </div>
            <Link to="/onboarding/plan" className="text-xs font-semibold text-brand underline">{t('checkout.change')}</Link>
          </div>
          <dl className="mt-6 space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-gray-600">{t('checkout.subtotal')}</dt><dd>{formatMoney(amount - vat, plans.currency, { decimals: 2 })}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-600">{t('checkout.vat')}</dt><dd>{formatMoney(vat, plans.currency, { decimals: 2 })}</dd></div>
            <div className="flex justify-between border-t border-gray-100 pt-3 text-base font-bold"><dt>{t('checkout.totalToday')}</dt><dd>{formatMoney(amount, plans.currency, { decimals: 2 })}</dd></div>
          </dl>
          {cycle === 'yearly' && (
            <p className="mt-4 rounded-xl bg-green-50 px-3 py-2 text-xs font-semibold text-green-700">
              {t('checkout.yearlySaving', { amount: formatMoney(plan.monthly * 12 - plan.yearly) })}
            </p>
          )}
          <p className="mt-4 text-xs leading-relaxed text-gray-500">{t('checkout.renewNote', { cycle: t(`plans.${cycle}`).toLowerCase() })}</p>
        </aside>
      </div>
    </div>
  );
}
