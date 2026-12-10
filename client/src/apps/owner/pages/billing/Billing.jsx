import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CreditCard, ExternalLink, TriangleAlert, CalendarClock, Receipt, Gift, RotateCcw, Ban, ArrowUpDown } from 'lucide-react';
import { Button, Modal, PageLoader, ConfirmDialog, EmptyState, Badge, useToast } from '../../../../components/ui';
import PlanCard, { CycleToggle } from '../../../../components/booking/PlanCard';
import { SubscriptionStatusBadge } from '../../../../components/booking/BookingBadges';
import { billingApi } from '../../../../services/auth';
import { getErrorMessage } from '../../../../services/api';
import { useAuth } from '../../../../store/AuthContext';
import { formatDate, formatMoney } from '../../../../utils/format';

function Usage({ label, used, max }) {
  const { t } = useTranslation();
  const unlimited = max === null || max === undefined;
  const pct = unlimited ? 8 : Math.min(100, Math.round((used / Math.max(max, 1)) * 100));
  return (
    <div>
      <div className="flex justify-between text-sm"><span className="text-gray-600">{label}</span><span className="font-semibold">{used} / {unlimited ? '∞' : max}</span></div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-100">
        <div className={`h-full rounded-full ${pct >= 100 ? 'bg-brand-accent' : 'bg-brand'}`} style={{ width: `${pct}%` }} />
      </div>
      {!unlimited && used >= max && <p className="mt-1 text-xs text-brand-accent">{t('billing.limitReached')}</p>}
    </div>
  );
}

export default function Billing() {
  const { t } = useTranslation();
  const toast = useToast();
  const { setTenant } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [changing, setChanging] = useState(false);
  const [cycle, setCycle] = useState('monthly');
  const [confirmPlan, setConfirmPlan] = useState(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState('');

  const load = useCallback(() => billingApi.subscription().then((d) => {
    setData(d);
    setTenant(d.tenant);
    setCycle(d.tenant.subscription.billingCycle || 'monthly');
  }).catch((err) => setError(getErrorMessage(err))), [setTenant]);
  useEffect(() => { load(); }, [load]);

  if (error) return <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>;
  if (!data) return <PageLoader />;

  const { tenant, plan, usage, payments } = data;
  const sub = tenant.subscription;
  const stripeManaged = sub.managedByStripe && ['active', 'past_due'].includes(sub.status);

  const run = async (key, fn, okMsg) => {
    setBusy(key);
    try {
      const res = await fn();
      if (res?.tenant) setTenant(res.tenant);
      if (okMsg) toast(okMsg, 'success');
      await load();
      return res;
    } catch (err) {
      toast(getErrorMessage(err), 'error');
      return null;
    } finally { setBusy(''); }
  };

  const doChange = async () => {
    const res = await run('change', () => billingApi.changePlan({ plan: confirmPlan.code, billingCycle: cycle }), t('billing.changedToast', { plan: confirmPlan.name }));
    if (res) { setConfirmPlan(null); setChanging(false); }
  };
  const portal = () => run('portal', async () => { const { url } = await billingApi.portal(); window.location.assign(url); });

  return (
    <div className="mx-auto max-w-6xl space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-3xl font-semibold">{t('nav.billing')}</h1>
        <p className="mt-1 text-sm text-gray-500">{t('billing.subtitle')}</p>
      </div>

      {sub.status === 'past_due' && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center">
          <TriangleAlert className="h-5 w-5 shrink-0" />
          <p className="flex-1">{t('billing.pastDue')}</p>
          {data.hasBillingAccount && <Button size="sm" variant="secondary" onClick={portal} loading={busy === 'portal'}>{t('billing.updateCard')}</Button>}
        </div>
      )}
      {sub.cancelAtPeriodEnd && (
        <div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 text-sm sm:flex-row sm:items-center">
          <CalendarClock className="h-5 w-5 shrink-0 text-brand-accent" />
          <p className="flex-1">{t('billing.endsOn', { date: formatDate(sub.currentPeriodEnd) })}</p>
          <Button size="sm" onClick={() => run('resume', billingApi.resume, t('billing.resumedToast'))} loading={busy === 'resume'}><RotateCcw className="h-4 w-4" /> {t('billing.resume')}</Button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl bg-white p-6 shadow-card lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-gray-500">{t('billing.currentPlan')}</p>
              <h2 className="mt-1 font-display text-3xl font-semibold">{plan?.name || sub.planName || '—'}</h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <SubscriptionStatusBadge status={sub.status} />
                {sub.billingCycle && <Badge>{t(`plans.${sub.billingCycle}`)}</Badge>}
                {sub.complimentary && <Badge tone="accent"><Gift className="h-3 w-3" /> {t('billing.complimentary')}</Badge>}
              </div>
            </div>
            {plan && sub.billingCycle && plan.prices[sub.billingCycle] != null && (
              <p className="text-right">
                <span className="text-2xl font-bold">{formatMoney(plan.prices[sub.billingCycle], plan.currency, { decimals: 2 })}</span>
                <span className="text-sm text-gray-500">/{t(sub.billingCycle === 'yearly' ? 'plans.year' : 'plans.month')}</span>
              </p>
            )}
          </div>
          <dl className="mt-6 grid gap-4 border-t border-gray-100 pt-5 text-sm sm:grid-cols-2">
            <div><dt className="text-gray-500">{t(sub.cancelAtPeriodEnd ? 'billing.accessUntil' : 'billing.renewsOn')}</dt><dd className="mt-0.5 font-semibold">{sub.currentPeriodEnd ? formatDate(sub.currentPeriodEnd) : t('billing.noEnd')}</dd></div>
            <div><dt className="text-gray-500">{t('billing.billedVia')}</dt><dd className="mt-0.5 font-semibold">{sub.managedByStripe ? 'Stripe' : sub.complimentary ? t('billing.complimentary') : '—'}</dd></div>
          </dl>
          <div className="mt-6 flex flex-wrap gap-2">
            {stripeManaged ? (
              <Button onClick={() => setChanging(true)}><ArrowUpDown className="h-4 w-4" /> {t('billing.changePlan')}</Button>
            ) : (
              <Button as={Link} to="/onboarding/plan"><CreditCard className="h-4 w-4" /> {t(sub.complimentary ? 'billing.subscribe' : 'billing.choosePlan')}</Button>
            )}
            {data.hasBillingAccount && <Button variant="secondary" onClick={portal} loading={busy === 'portal'}><ExternalLink className="h-4 w-4" /> {t('billing.manageCard')}</Button>}
            {stripeManaged && !sub.cancelAtPeriodEnd && (
              <Button variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setCancelOpen(true)}><Ban className="h-4 w-4" /> {t('billing.cancel')}</Button>
            )}
          </div>
          {sub.complimentary && <p className="mt-4 text-xs text-gray-500">{t('billing.complimentaryNote')}</p>}
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-card">
          <h2 className="font-semibold">{t('billing.usage')}</h2>
          <div className="mt-5 space-y-5">
            <Usage label={t('sf.title')} used={usage.storefronts} max={plan?.limits.storefronts} />
            <Usage label={t('nav.properties')} used={usage.properties} max={plan?.limits.properties} />
            <Usage label={t('billing.roomUnits')} used={usage.rooms} max={plan?.limits.rooms} />
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl bg-white shadow-card">
        <div className="border-b border-gray-100 px-5 py-4"><h2 className="font-semibold">{t('billing.history')}</h2></div>
        {payments.length === 0 ? <EmptyState icon={Receipt} title={t('billing.noPayments')} /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50/60 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                <tr><th className="px-5 py-3">{t('admin.payments.date')}</th><th className="px-5 py-3">{t('checkout.plan')}</th><th className="px-5 py-3">{t('admin.payments.card')}</th><th className="px-5 py-3">{t('admin.payments.status')}</th><th className="px-5 py-3 text-right">{t('admin.payments.amount')}</th><th className="px-5 py-3" /></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {payments.map((p) => (
                  <tr key={p._id}>
                    <td className="whitespace-nowrap px-5 py-3 text-gray-600">{formatDate(p.createdAt)}</td>
                    <td className="px-5 py-3">{p.planName || p.plan} · {t(`plans.${p.billingCycle}`)}{p.billingReason === 'subscription_update' && <span className="ml-1 text-xs text-gray-500">({t('billing.proration')})</span>}</td>
                    <td className="px-5 py-3 font-mono text-xs uppercase">{p.card?.last4 ? `${p.card.brand} •••• ${p.card.last4}` : '—'}</td>
                    <td className="px-5 py-3"><Badge tone={p.status === 'succeeded' ? 'green' : p.status === 'refunded' ? 'blue' : 'red'}>{t(`paymentStatus.${p.status}`)}</Badge></td>
                    <td className="px-5 py-3 text-right font-semibold">{formatMoney(p.amount, p.currency, { decimals: 2 })}</td>
                    <td className="px-5 py-3 text-right">{p.stripe?.hostedInvoiceUrl && <a href={p.stripe.hostedInvoiceUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand hover:underline">{t('billing.invoice')}</a>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal size="lg" open={changing} onClose={() => setChanging(false)} title={t('billing.changePlan')}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <CycleToggle value={cycle} onChange={setCycle} />
          <p className="text-xs text-gray-500">{t('billing.prorationNote')}</p>
        </div>
        <div className="grid max-h-[65vh] gap-5 overflow-y-auto px-1 pb-1 pt-4 md:grid-cols-2">
          {data.plans.map((p) => {
            const current = p.code === sub.plan && cycle === sub.billingCycle;
            return <PlanCard key={p.id} plan={p} cycle={cycle} current={current} disabled={current} onChoose={setConfirmPlan} cta={current ? t('billing.currentPlan') : t('billing.switchTo', { plan: p.name })} />;
          })}
        </div>
      </Modal>
      <ConfirmDialog open={!!confirmPlan} onClose={() => setConfirmPlan(null)} onConfirm={doChange} loading={busy === 'change'} tone="primary"
        title={t('billing.confirmChangeTitle', { plan: confirmPlan?.name })}
        message={confirmPlan ? t('billing.confirmChangeText', { plan: confirmPlan.name, amount: formatMoney(confirmPlan.prices[cycle] || 0, confirmPlan.currency, { decimals: 2 }), cycle: t(`plans.${cycle}`).toLowerCase() }) : ''}
        confirmLabel={t('billing.confirmChange')} />
      <ConfirmDialog open={cancelOpen} onClose={() => setCancelOpen(false)} loading={busy === 'cancel'}
        onConfirm={async () => { await run('cancel', billingApi.cancel, t('billing.canceledToast')); setCancelOpen(false); }}
        title={t('billing.cancelTitle')} message={t('billing.cancelText', { date: formatDate(sub.currentPeriodEnd) })} confirmLabel={t('billing.cancel')} />
    </div>
  );
}
