import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Lock, ArrowLeft, ShieldCheck, CreditCard, Info, TriangleAlert } from 'lucide-react';
import { Button, PageLoader } from '../../../components/ui';
import { planLimitsText } from '../../../components/booking/PlanCard';
import { billingApi } from '../../../services/auth';
import { getErrorMessage } from '../../../services/api';
import { formatMoney } from '../../../utils/format';

// Order summary → Stripe Checkout (hosted, PCI-compliant). Card details never touch our servers.
export default function Checkout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const planCode = params.get('plan');
  const cycle = params.get('cycle') === 'monthly' ? 'monthly' : 'yearly';
  const canceled = params.get('canceled') === '1';

  const [catalogue, setCatalogue] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { billingApi.plans().then(setCatalogue).catch(() => navigate('/onboarding/plan')); }, [navigate]);

  if (!catalogue) return <PageLoader />;
  const plan = catalogue.plans.find((p) => p.code === planCode);
  if (!plan || plan.prices[cycle] == null) return <Navigate to="/onboarding/plan" replace />;

  const amount = plan.prices[cycle];
  const vat = Math.round(amount - amount / 1.22); // prices include 22% Italian VAT
  const yearlySaving = cycle === 'yearly' && plan.prices.monthly != null ? plan.prices.monthly * 12 - amount : 0;

  const pay = async () => {
    setLoading(true);
    setError('');
    try {
      const { url } = await billingApi.checkout({ plan: plan.code, billingCycle: cycle });
      window.location.assign(url);
    } catch (err) {
      setError(getErrorMessage(err));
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
        <section className="rounded-3xl bg-white p-6 ring-1 ring-gray-200 sm:p-8">
          {canceled && (
            <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <Info className="mt-0.5 h-5 w-5 shrink-0" /> {t('checkout.canceledNotice')}
            </div>
          )}
          {!catalogue.stripeEnabled && (
            <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" /> {t('checkout.disabled')}
            </div>
          )}
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-light text-brand"><CreditCard className="h-6 w-6" /></span>
            <div>
              <h2 className="text-lg font-semibold">{t('checkout.stripeTitle')}</h2>
              <p className="mt-1 text-sm text-gray-600">{t('checkout.stripeText')}</p>
            </div>
          </div>
          <ul className="mt-6 space-y-2 text-sm text-gray-600">
            {['step1', 'step2', 'step3'].map((k, i) => (
              <li key={k} className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sand text-xs font-bold text-brand">{i + 1}</span>
                {t(`checkout.${k}`)}
              </li>
            ))}
          </ul>
          {error && <div role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
          <Button onClick={pay} variant="accent" size="lg" loading={loading} disabled={!catalogue.stripeEnabled} className="mt-8 w-full">
            <Lock className="h-4 w-4" /> {t('checkout.continue', { amount: formatMoney(amount, plan.currency, { decimals: 2 }) })}
          </Button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-gray-500"><ShieldCheck className="h-3.5 w-3.5" /> {t('checkout.secure')}</p>
        </section>

        <aside className="h-fit rounded-3xl bg-sand p-6 ring-1 ring-gray-200 sm:p-8 @3xl:sticky @3xl:top-6">
          <h2 className="font-semibold">{t('checkout.summary')}</h2>
          <div className="mt-5 rounded-2xl bg-brand-light p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold text-brand">{plan.name}</p>
                <p className="text-xs text-gray-600">{t(`plans.${cycle}`)}</p>
              </div>
              <Link to="/onboarding/plan" className="text-xs font-semibold text-brand underline">{t('checkout.change')}</Link>
            </div>
            <ul className="mt-3 space-y-0.5 text-xs text-gray-600">{planLimitsText(t, plan.limits).map((l) => <li key={l}>· {l}</li>)}</ul>
          </div>
          <dl className="mt-6 space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-gray-600">{t('checkout.subtotal')}</dt><dd>{formatMoney(amount - vat, plan.currency, { decimals: 2 })}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-600">{t('checkout.vat')}</dt><dd>{formatMoney(vat, plan.currency, { decimals: 2 })}</dd></div>
            <div className="flex justify-between border-t border-gray-200 pt-3 text-base font-bold"><dt>{t('checkout.totalToday')}</dt><dd>{formatMoney(amount, plan.currency, { decimals: 2 })}</dd></div>
          </dl>
          {yearlySaving > 0 && (
            <p className="mt-4 rounded-xl bg-green-50 px-3 py-2 text-xs font-semibold text-green-700">{t('checkout.yearlySaving', { amount: formatMoney(yearlySaving, plan.currency) })}</p>
          )}
          <p className="mt-4 text-xs leading-relaxed text-gray-500">{t('checkout.renewNote', { cycle: t(`plans.${cycle}`).toLowerCase() })}</p>
        </aside>
      </div>
    </div>
  );
}
