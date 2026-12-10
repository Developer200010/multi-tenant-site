import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Plus, Pencil, Trash2, Power, Sparkles, Users, Euro, TriangleAlert, Gift, CreditCard, PackageOpen, ExternalLink, CircleCheck, Zap,
} from 'lucide-react';
import {
  Badge, Button, ConfirmDialog, EmptyState, FilterTabs, Input, Loader, Modal, Pagination, SearchInput, Select, useToast,
} from '../../../components/ui';
import { SubscriptionStatusBadge } from '../../../components/booking/BookingBadges';
import { planLimitsText } from '../../../components/booking/PlanCard';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { formatDate, formatMoney } from '../../../utils/format';
import { PageHeader, StatCard, InfoList, Initials } from '../components/AdminUI';
import PlanFormModal from '../components/PlanFormModal';

// ——— Plans catalogue ———
function PlansPanel() {
  const { t } = useTranslation();
  const toast = useToast();
  const [plans, setPlans] = useState(null);
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(() => adminApi.plans().then((d) => setPlans(d.items)).catch((err) => toast(getErrorMessage(err), 'error')), [toast]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (p) => {
    setBusy(p.id);
    try {
      await adminApi.updatePlan(p.id, { active: !p.active });
      toast(t(p.active ? 'plansAdmin.deactivatedToast' : 'plansAdmin.activatedToast', { name: p.name }), 'success');
      load();
    } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setBusy(''); }
  };
  const remove = async () => {
    setBusy('delete');
    try {
      await adminApi.deletePlan(toDelete.id);
      toast(t('plansAdmin.deletedToast'), 'success');
      setToDelete(null);
      load();
    } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setBusy(''); }
  };

  if (!plans) return <div className="py-16 text-center text-brand"><Loader /></div>;
  return (
    <>
      <div className="mb-4 flex justify-end"><Button onClick={() => setEditing(null)}><Plus className="h-4 w-4" /> {t('plansAdmin.new')}</Button></div>
      {plans.length === 0 ? (
        <div className="rounded-2xl bg-white shadow-card"><EmptyState icon={PackageOpen} title={t('plansAdmin.empty')} text={t('plansAdmin.emptyText')} action={<Button onClick={() => setEditing(null)}><Plus className="h-4 w-4" /> {t('plansAdmin.new')}</Button>} /></div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((p) => (
            <article key={p.id} className={`flex flex-col rounded-2xl bg-white p-5 shadow-card ${p.active ? '' : 'opacity-70'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-lg font-bold">{p.name}</h3>
                  <p className="font-mono text-xs text-gray-500">{p.code}</p>
                </div>
                <div className="flex flex-wrap justify-end gap-1.5">
                  {p.popular && <Badge tone="accent"><Sparkles className="h-3 w-3" /> {t('plans.popular')}</Badge>}
                  <Badge tone={p.active ? 'green' : 'gray'} dot>{t(p.active ? 'plansAdmin.activeBadge' : 'plansAdmin.inactiveBadge')}</Badge>
                </div>
              </div>
              {p.description && <p className="mt-2 text-sm text-gray-500">{p.description}</p>}
              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-sand p-3 text-sm">
                <div><p className="text-xs text-gray-500">{t('plans.monthly')}</p><p className="font-bold">{p.prices.monthly != null ? formatMoney(p.prices.monthly, p.currency, { decimals: 2 }) : '—'}</p></div>
                <div><p className="text-xs text-gray-500">{t('plans.yearly')}</p><p className="font-bold">{p.prices.yearly != null ? formatMoney(p.prices.yearly, p.currency, { decimals: 2 }) : '—'}</p></div>
              </div>
              <ul className="mt-3 space-y-0.5 text-xs font-medium text-gray-700">{planLimitsText(t, p.limits).map((l) => <li key={l}>· {l}</li>)}</ul>
              {p.features.length > 0 && <p className="mt-3 line-clamp-2 text-xs text-gray-500">{p.features.join(' · ')}</p>}
              <div className="mt-4 flex items-center gap-3 border-t border-gray-100 pt-3 text-xs text-gray-600">
                <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {t('plansAdmin.subscribers', { count: p.subscribers })}</span>
                <span className={`inline-flex items-center gap-1 ${p.stripeSynced ? 'text-green-700' : 'text-gray-400'}`}><Zap className="h-3.5 w-3.5" /> {t(p.stripeSynced ? 'plansAdmin.stripeSynced' : 'plansAdmin.stripeLazy')}</span>
              </div>
              <div className="mt-4 flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setEditing(p)}><Pencil className="h-3.5 w-3.5" /> {t('common.edit')}</Button>
                <Button size="sm" variant="ghost" onClick={() => toggle(p)} loading={busy === p.id}><Power className="h-3.5 w-3.5" /> {t(p.active ? 'plansAdmin.deactivate' : 'plansAdmin.activate')}</Button>
                <Button size="sm" variant="ghost" className="ml-auto text-red-600 hover:bg-red-50" onClick={() => setToDelete(p)} disabled={p.subscribers > 0}
                  title={p.subscribers > 0 ? t('plansAdmin.inUse') : undefined}><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            </article>
          ))}
        </div>
      )}
      <PlanFormModal open={editing !== undefined} plan={editing} onClose={() => setEditing(undefined)}
        onSaved={(pl) => { toast(t(editing ? 'plansAdmin.savedToast' : 'plansAdmin.createdToast', { name: pl.name }), 'success'); load(); }} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} loading={busy === 'delete'}
        title={t('plansAdmin.deleteTitle')} message={t('plansAdmin.deleteText', { name: toDelete?.name })} confirmLabel={t('common.delete')} confirmText={toDelete?.code} />
    </>
  );
}

// ——— One owner's subscription ———
function SubscriptionModal({ tenantId, plans, onClose, onChanged }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [planCode, setPlanCode] = useState('');
  const [cycle, setCycle] = useState('monthly');
  const [endDate, setEndDate] = useState('');
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState(null); // 'now' | 'end'

  const load = useCallback(() => adminApi.subscription(tenantId).then((d) => {
    setData(d);
    setPlanCode(d.subscription.plan || plans[0]?.code || '');
    setCycle(d.subscription.billingCycle || 'monthly');
    setEndDate(d.subscription.currentPeriodEnd ? d.subscription.currentPeriodEnd.slice(0, 10) : '');
  }).catch((err) => toast(getErrorMessage(err), 'error')), [tenantId, plans, toast]);
  useEffect(() => { if (tenantId) load(); }, [tenantId, load]);

  const run = async (key, fn, msg) => {
    setBusy(key);
    try { await fn(); toast(msg, 'success'); await load(); onChanged(); } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setBusy(''); setConfirm(null); }
  };

  const s = data?.subscription;
  const stripeLive = s?.managedByStripe && ['active', 'past_due'].includes(s.status);
  const live = ['active', 'past_due'].includes(s?.status);
  const plan = plans.find((p) => p.code === planCode);

  return (
    <Modal open={!!tenantId} onClose={onClose} size="lg" title={data ? data.name : t('subsAdmin.title')}>
      {!data ? <div className="py-12 text-center text-brand"><Loader /></div> : (
        <div className="max-h-[70vh] space-y-6 overflow-y-auto px-1">
          <div className="flex flex-wrap items-center gap-2">
            <SubscriptionStatusBadge status={s.status} />
            {s.managedByStripe ? <Badge tone="blue"><CreditCard className="h-3 w-3" /> Stripe</Badge> : s.complimentary && <Badge tone="accent"><Gift className="h-3 w-3" /> {t('billing.complimentary')}</Badge>}
            {s.cancelAtPeriodEnd && <Badge tone="amber">{t('subsAdmin.cancelsAtEnd')}</Badge>}
            <Link to={`/super-admin/owners/${data.id}`} className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">{t('subsAdmin.openOwner')} <ExternalLink className="h-3.5 w-3.5" /></Link>
          </div>
          <InfoList items={[
            [t('admin.owners.cols.owner'), data.owner ? `${data.owner.firstName} ${data.owner.lastName} · ${data.owner.email}` : '—'],
            [t('checkout.plan'), s.planName ? `${s.planName} · ${t(`plans.${s.billingCycle}`)}` : '—'],
            [t('subsAdmin.price'), s.price != null ? formatMoney(s.price, 'eur', { decimals: 2 }) : '—'],
            [t('subsAdmin.periodStart'), s.currentPeriodStart ? formatDate(s.currentPeriodStart) : '—'],
            [t(s.cancelAtPeriodEnd ? 'billing.accessUntil' : 'billing.renewsOn'), s.currentPeriodEnd ? formatDate(s.currentPeriodEnd) : t('billing.noEnd')],
            [t('subsAdmin.totalPaid'), formatMoney(data.payments.totalPaid, 'eur', { decimals: 2 })],
            [t('subsAdmin.usage'), `${t('sf.title')} ${data.usage.storefronts} · ${t('nav.properties')} ${data.usage.properties} · ${t('billing.roomUnits')} ${data.usage.rooms}`],
          ]} />

          <section className="rounded-2xl border border-gray-200 p-4">
            <h3 className="font-semibold">{t('subsAdmin.changePlan')}</h3>
            <p className="mt-1 text-xs text-gray-500">{t(stripeLive ? 'subsAdmin.changeStripe' : 'subsAdmin.changeComp')}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Select value={planCode} onChange={(e) => setPlanCode(e.target.value)} options={plans.map((p) => ({ value: p.code, label: `${p.name}${p.active ? '' : ` (${t('plansAdmin.inactiveBadge')})`}` }))} />
              <Select value={cycle} onChange={(e) => setCycle(e.target.value)} options={['monthly', 'yearly'].map((c) => ({ value: c, label: t(`plans.${c}`), disabled: plan && plan.prices[c] == null }))} />
              <Button loading={busy === 'plan'} disabled={!plan || plan.prices[cycle] == null || (planCode === s.plan && cycle === s.billingCycle && live)}
                onClick={() => run('plan', () => adminApi.changeSubscriptionPlan(data.id, { plan: planCode, billingCycle: cycle }), t('subsAdmin.planChangedToast'))}>
                {t(stripeLive ? 'subsAdmin.applyStripe' : 'subsAdmin.grant')}
              </Button>
            </div>
          </section>

          {!stripeLive && live && (
            <section className="rounded-2xl border border-gray-200 p-4">
              <h3 className="font-semibold">{t('subsAdmin.endDate')}</h3>
              <p className="mt-1 text-xs text-gray-500">{t('subsAdmin.endDateHint')}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-48" />
                <Button variant="secondary" loading={busy === 'end'} onClick={() => run('end', () => adminApi.setSubscriptionEnd(data.id, endDate || null), t('subsAdmin.endSavedToast'))}>{t('common.save')}</Button>
                {endDate && <Button variant="ghost" onClick={() => setEndDate('')}>{t('subsAdmin.noEnd')}</Button>}
              </div>
            </section>
          )}

          <div className="flex flex-wrap gap-2">
            {live && !s.cancelAtPeriodEnd && stripeLive && <Button variant="secondary" onClick={() => setConfirm('end')}>{t('subsAdmin.cancelAtEnd')}</Button>}
            {live && <Button variant="danger" onClick={() => setConfirm('now')}>{t('subsAdmin.cancelNow')}</Button>}
            {(s.cancelAtPeriodEnd || (!s.managedByStripe && ['canceled', 'expired'].includes(s.status))) && (
              <Button onClick={() => run('resume', () => adminApi.resumeSubscription(data.id), t('subsAdmin.resumedToast'))} loading={busy === 'resume'}>{t('billing.resume')}</Button>
            )}
          </div>

          <section>
            <h3 className="mb-2 font-semibold">{t('billing.history')}</h3>
            {data.paymentHistory.length === 0 ? <p className="text-sm text-gray-500">{t('billing.noPayments')}</p> : (
              <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 text-sm">
                {data.paymentHistory.map((p) => (
                  <li key={p._id} className="flex items-center gap-3 px-3 py-2">
                    <span className="w-28 text-gray-500">{formatDate(p.createdAt)}</span>
                    <span className="flex-1 truncate">{p.planName || p.plan} · {t(`plans.${p.billingCycle}`)} <span className="font-mono text-xs text-gray-400">{p.reference}</span></span>
                    <Badge tone={p.status === 'succeeded' ? 'green' : p.status === 'refunded' ? 'blue' : 'red'}>{t(`paymentStatus.${p.status}`)}</Badge>
                    <span className="w-24 text-right font-semibold">{formatMoney(p.amount, p.currency, { decimals: 2 })}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} loading={busy === 'cancel'}
        onConfirm={() => run('cancel', () => adminApi.cancelSubscription(data.id, { immediately: confirm === 'now' }), t('subsAdmin.canceledToast'))}
        title={t(confirm === 'now' ? 'subsAdmin.cancelNowTitle' : 'subsAdmin.cancelAtEndTitle')}
        message={t(confirm === 'now' ? (stripeLive ? 'subsAdmin.cancelNowStripe' : 'subsAdmin.cancelNowText') : 'subsAdmin.cancelAtEndText', { date: s?.currentPeriodEnd ? formatDate(s.currentPeriodEnd) : '' })}
        confirmLabel={t('subsAdmin.confirmCancel')} />
    </Modal>
  );
}

// ——— Subscribers ———
function SubscribersPanel() {
  const { t } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'all';
  const plan = params.get('plan') || '';
  const billing = params.get('billing') || 'all';
  const q = params.get('q') || '';
  const page = Number(params.get('page')) || 1;
  const [data, setData] = useState(null);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v && v !== 'all' ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };
  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await adminApi.subscriptions({ status, plan: plan || undefined, billing, q, page, limit: 20 })); } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setLoading(false); }
  }, [status, plan, billing, q, page, toast]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { adminApi.plans().then((d) => setPlans(d.items)).catch(() => {}); }, []);

  const counts = data?.counts || {};
  const tabs = ['all', 'active', 'past_due', 'canceled', 'expired'].map((v) => ({ value: v, label: t(v === 'all' ? 'admin.owners.all' : `subStatus.${v}`), count: v === 'all' ? undefined : counts[v] || 0 }));

  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard icon={Euro} label={t('admin.overview.mrr')} value={formatMoney(data?.mrr || 0)} hint={t('subsAdmin.mrrHint')} />
        <StatCard icon={CircleCheck} tone="green" label={t('subStatus.active')} value={counts.active || 0} />
        <StatCard icon={TriangleAlert} tone="amber" label={t('subStatus.past_due')} value={counts.past_due || 0} hint={t('subsAdmin.pastDueHint')} />
      </div>
      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <FilterTabs tabs={tabs} value={status} onChange={(v) => update({ status: v })} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select className="sm:w-44" value={plan} onChange={(e) => update({ plan: e.target.value })} placeholder={t('admin.owners.allPlans')} options={plans.map((p) => ({ value: p.code, label: p.name }))} />
          <Select className="sm:w-44" value={billing} onChange={(e) => update({ billing: e.target.value })}
            options={[{ value: 'all', label: t('subsAdmin.allBilling') }, { value: 'stripe', label: 'Stripe' }, { value: 'complimentary', label: t('billing.complimentary') }]} />
          <SearchInput className="sm:w-64" value={q} onChange={(v) => update({ q: v })} placeholder={t('admin.owners.search')} />
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="border-b border-gray-100 bg-gray-50/60 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr><th className="px-5 py-3">{t('admin.owners.cols.owner')}</th><th className="px-5 py-3">{t('checkout.plan')}</th><th className="px-5 py-3">{t('admin.owners.cols.status')}</th><th className="px-5 py-3">{t('billing.billedVia')}</th><th className="px-5 py-3">{t('subsAdmin.renewal')}</th><th className="px-5 py-3 text-right">{t('subsAdmin.totalPaid')}</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && !data ? <tr><td colSpan={6} className="py-16 text-center text-brand"><Loader /></td></tr>
                : data?.items.length === 0 ? <tr><td colSpan={6}><EmptyState icon={Users} title={t('subsAdmin.empty')} /></td></tr>
                : data.items.map((r) => (
                  <tr key={r.id} onClick={() => setOpen(r.id)} className={`cursor-pointer hover:bg-gray-50 ${loading ? 'opacity-60' : ''}`}>
                    <td className="px-5 py-3"><div className="flex items-center gap-3"><Initials first={r.owner?.firstName} last={r.owner?.lastName} /><div><p className="font-semibold">{r.name}</p><p className="text-xs text-gray-500">{r.owner?.email}</p></div></div></td>
                    <td className="px-5 py-3"><p className="font-medium">{r.subscription.planName}</p><p className="text-xs text-gray-500">{r.subscription.billingCycle && t(`plans.${r.subscription.billingCycle}`)}{r.subscription.price != null && ` · ${formatMoney(r.subscription.price)}`}</p></td>
                    <td className="px-5 py-3"><SubscriptionStatusBadge status={r.subscription.status} />{r.subscription.cancelAtPeriodEnd && <p className="mt-1 text-[11px] text-amber-700">{t('subsAdmin.cancelsAtEnd')}</p>}</td>
                    <td className="px-5 py-3">{r.subscription.managedByStripe ? 'Stripe' : r.subscription.complimentary ? t('billing.complimentary') : '—'}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-gray-600">{r.subscription.currentPeriodEnd ? formatDate(r.subscription.currentPeriodEnd) : t('billing.noEnd')}</td>
                    <td className="px-5 py-3 text-right"><p className="font-semibold">{formatMoney(r.payments.totalPaid, 'eur', { decimals: 2 })}</p><p className="text-[11px] text-gray-500">{t('admin.payments.count', { count: r.payments.count })}</p></td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {data && <div className="border-t border-gray-100 px-4"><Pagination page={data.page} pages={data.pages} total={data.total} onChange={(pg) => update({ page: String(pg) })} /></div>}
      </div>
      <SubscriptionModal tenantId={open} plans={plans} onClose={() => setOpen(null)} onChanged={load} />
    </>
  );
}

export default function Subscriptions() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'plans';
  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <PageHeader title={t('subsAdmin.title')} subtitle={t('subsAdmin.subtitle')} />
      <div className="mb-6 inline-flex rounded-xl bg-white p-1 shadow-card">
        {['plans', 'subscribers'].map((k) => (
          <button key={k} onClick={() => setParams(k === 'plans' ? {} : { tab: k }, { replace: true })}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${tab === k ? 'bg-brand text-white' : 'text-gray-600 hover:text-ink'}`}>{t(`subsAdmin.tabs.${k}`)}</button>
        ))}
      </div>
      {tab === 'plans' ? <PlansPanel /> : <SubscribersPanel />}
    </div>
  );
}
