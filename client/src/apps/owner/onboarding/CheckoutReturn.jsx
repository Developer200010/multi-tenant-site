import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CircleCheckBig, ArrowRight, Loader2, TriangleAlert } from 'lucide-react';
import { Button } from '../../../components/ui';
import { billingApi, LIVE_SUBSCRIPTION } from '../../../services/auth';
import { getErrorMessage } from '../../../services/api';
import { useAuth } from '../../../store/AuthContext';
import { formatMoney, formatDate } from '../../../utils/format';

// Stripe redirects here after payment. The server verifies the Checkout Session with Stripe
// (the URL alone proves nothing); webhooks may arrive a few seconds later, so we poll briefly.
export default function CheckoutReturn() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { setTenant } = useAuth();
  const [params] = useSearchParams();
  const sessionId = params.get('session_id');
  const [state, setState] = useState({ phase: 'checking' }); // checking | done | pending | error
  const tries = useRef(0);

  useEffect(() => {
    if (!sessionId) { setState({ phase: 'error', message: t('checkout.return.missing') }); return undefined; }
    let timer;
    const check = async () => {
      try {
        const res = await billingApi.syncCheckout(sessionId);
        if (LIVE_SUBSCRIPTION.includes(res.tenant.subscription.status)) {
          setState({ phase: 'done', ...res });
        } else if (tries.current < 8 && res.checkoutStatus !== 'expired') {
          tries.current += 1;
          timer = setTimeout(check, 2000);
        } else {
          setState({ phase: 'pending', ...res });
        }
      } catch (err) {
        setState({ phase: 'error', message: getErrorMessage(err) });
      }
    };
    check();
    return () => clearTimeout(timer);
  }, [sessionId, t]);

  // Apply the new tenant state only when leaving, otherwise the onboarding guard would redirect first.
  const onContinue = () => {
    setTenant(state.tenant);
    navigate(state.tenant.status === 'active' ? '/owner/billing' : '/onboarding/status');
  };

  if (state.phase === 'checking') {
    return (
      <div className="mx-auto max-w-lg rounded-3xl bg-white p-10 text-center shadow-float">
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-brand" />
        <h1 className="mt-6 font-display text-2xl font-semibold">{t('checkout.return.checking')}</h1>
        <p className="mt-2 text-sm text-gray-600">{t('checkout.return.checkingText')}</p>
      </div>
    );
  }
  if (state.phase !== 'done') {
    return (
      <div className="mx-auto max-w-lg rounded-3xl bg-white p-10 text-center shadow-float">
        <TriangleAlert className="mx-auto h-10 w-10 text-amber-500" />
        <h1 className="mt-6 font-display text-2xl font-semibold">{t(state.phase === 'pending' ? 'checkout.return.pendingTitle' : 'checkout.return.errorTitle')}</h1>
        <p className="mt-2 text-sm text-gray-600">{state.message || t('checkout.return.pendingText')}</p>
        <div className="mt-6 flex justify-center gap-3">
          <Button variant="secondary" onClick={() => window.location.reload()}>{t('common.retry')}</Button>
          <Button as={Link} to="/onboarding/plan">{t('checkout.changePlan')}</Button>
        </div>
      </div>
    );
  }

  const { tenant, payment } = state;
  return (
    <div className="mx-auto max-w-lg animate-fade-up rounded-3xl bg-white p-8 text-center shadow-float sm:p-12">
      <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-50">
        <CircleCheckBig className="h-11 w-11 text-green-600" />
      </span>
      <h1 className="mt-6 font-display text-3xl font-semibold">{t('checkout.success.title')}</h1>
      <p className="mt-3 text-gray-600">{t(tenant.status === 'active' ? 'checkout.success.textActive' : 'checkout.success.text', { name: tenant.name })}</p>
      <dl className="mt-8 space-y-2 rounded-2xl bg-sand p-5 text-left text-sm">
        <div className="flex justify-between"><dt className="text-gray-500">{t('checkout.plan')}</dt><dd className="font-semibold">{tenant.subscription.planName} · {t(`plans.${tenant.subscription.billingCycle}`)}</dd></div>
        {payment && <div className="flex justify-between"><dt className="text-gray-500">{t('checkout.success.paid')}</dt><dd className="font-semibold">{formatMoney(payment.amount, payment.currency, { decimals: 2 })}</dd></div>}
        <div className="flex justify-between"><dt className="text-gray-500">{t('checkout.success.renews')}</dt><dd className="font-semibold">{formatDate(tenant.subscription.currentPeriodEnd)}</dd></div>
        {payment && <div className="flex justify-between"><dt className="text-gray-500">{t('checkout.success.reference')}</dt><dd className="font-mono text-xs">{payment.reference}</dd></div>}
      </dl>
      <Button onClick={onContinue} size="lg" className="mt-8 w-full">
        {t(tenant.status === 'active' ? 'checkout.success.ctaActive' : 'checkout.success.cta')} <ArrowRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
