import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Building2, Hourglass, Euro, Globe, Users, CreditCard, Check, ArrowRight, Inbox, Store } from 'lucide-react';
import { PageLoader, Badge, EmptyState, useToast } from '../../../components/ui';
import HealthStatus from '../../../components/HealthStatus';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { formatMoney, formatDate } from '../../../utils/format';
import { PageHeader, StatCard, Panel, Initials } from '../components/AdminUI';

function SignupsChart({ data }) {
  const { t } = useTranslation();
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div>
      <div className="flex h-40 items-end gap-1">
        {data.map((d) => (
          <div key={d.date} className="group relative flex-1">
            <div className="w-full rounded-t-md bg-brand/80 transition group-hover:bg-brand-accent" style={{ height: `${Math.max(4, (d.count / max) * 150)}px`, opacity: d.count ? 1 : 0.25 }} />
            <span className="pointer-events-none absolute -top-8 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[11px] text-white group-hover:block">
              {formatDate(d.date, { day: 'numeric', month: 'short' })}: {d.count}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-gray-400">
        <span>{formatDate(data[0].date, { day: 'numeric', month: 'short' })}</span>
        <span>{t('admin.overview.today')}</span>
      </div>
    </div>
  );
}

export default function Overview() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [approving, setApproving] = useState(null);

  const load = useCallback(() => adminApi.stats().then(setData).catch((err) => setError(getErrorMessage(err))), []);
  useEffect(() => { load(); }, [load]);

  const approve = async (id) => {
    setApproving(id);
    try {
      await adminApi.approveOwner(id);
      toast(t('admin.owners.approvedToast'), 'success');
      await load();
    } catch (err) {
      toast(getErrorMessage(err), 'error');
    } finally {
      setApproving(null);
    }
  };

  if (error) return <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>;
  if (!data) return <PageLoader />;

  // Plans come from the database: colour them by position
  const planMix = Array.isArray(data.subscriptions.planMix) ? data.subscriptions.planMix : [];
  const planTotal = planMix.reduce((a, p) => a + p.count, 0) || 1;
  const PALETTE = ['bg-sun', 'bg-brand-accent', 'bg-brand', 'bg-violet-500', 'bg-blue-500', 'bg-green-600'];
  const colorOf = (i) => PALETTE[i % PALETTE.length];

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <PageHeader title={t('admin.overview.title')} subtitle={t('admin.overview.subtitle')} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <StatCard icon={Hourglass} tone="amber" label={t('admin.overview.pending')} value={data.owners.pending_review || 0} hint={t('admin.overview.pendingHint')} onClick={() => navigate('/super-admin/owners?status=pending_review')} />
        <StatCard icon={Building2} label={t('admin.overview.owners')} value={data.owners.total} hint={t('admin.overview.ownersHint', { count: data.owners.active || 0 })} onClick={() => navigate('/super-admin/owners')} />
        <StatCard icon={Euro} tone="green" label={t('admin.overview.mrr')} value={formatMoney(data.subscriptions.mrr)} hint={t('admin.overview.mrrHint', { count: data.subscriptions.active })} />
        <StatCard icon={CreditCard} tone="accent" label={t('admin.overview.revenue')} value={formatMoney(data.revenueTotal)} hint={t('admin.overview.revenueHint')} onClick={() => navigate('/super-admin/payments')} />
        <StatCard icon={Store} tone="accent" label={t('sf.admin.statLabel')} value={data.storefronts?.published ?? 0} hint={t('sf.admin.statHint', { count: data.storefronts?.draft ?? 0 })} onClick={() => navigate('/super-admin/storefronts')} />
        <StatCard icon={Globe} label={t('admin.overview.live')} value={data.properties.published} hint={t('admin.overview.liveHint', { count: data.properties.draft })} onClick={() => navigate('/super-admin/properties')} />
        <StatCard icon={Users} label={t('admin.overview.travellers')} value={data.travellers} hint={t('admin.overview.travellersHint')} onClick={() => navigate('/super-admin/travellers')} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2" padded={false} title={t('admin.overview.queue')}
          action={<Link to="/super-admin/owners?status=pending_review" className="text-sm font-semibold text-brand hover:underline">{t('admin.overview.viewAll')}</Link>}>
          {data.pending.length === 0 ? (
            <EmptyState icon={Inbox} title={t('admin.overview.queueEmpty')} text={t('admin.overview.queueEmptyText')} />
          ) : (
            <ul className="divide-y divide-gray-100">
              {data.pending.map((p) => (
                <li key={p.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                  <Initials first={p.owner?.firstName} last={p.owner?.lastName} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/super-admin/owners/${p.id}`} className="font-semibold hover:underline">{p.name}</Link>
                    <p className="truncate text-xs text-gray-500">
                      {p.owner?.firstName} {p.owner?.lastName} · {p.owner?.email} · {t('admin.overview.submitted', { date: formatDate(p.submittedAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) })}
                    </p>
                  </div>
                  {p.plan && <Badge tone="brand">{p.planName || p.plan}</Badge>}
                  <div className="flex gap-2">
                    <Link to={`/super-admin/owners/${p.id}`} className="rounded-xl border border-gray-300 px-3 py-2 text-sm font-semibold hover:bg-gray-50">{t('admin.review')}</Link>
                    <button onClick={() => approve(p.id)} disabled={approving === p.id}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-green-600 px-3 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60">
                      <Check className="h-4 w-4" /> {t('admin.approve')}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={t('admin.overview.planMix')}>
          <div className="flex h-3 overflow-hidden rounded-full bg-gray-100">
            {planMix.map((p, i) => (
              <div key={p.code} className={colorOf(i)} style={{ width: `${(p.count / planTotal) * 100}%` }} />
            ))}
          </div>
          <ul className="mt-4 space-y-2.5 text-sm">
            {planMix.map((p, i) => (
              <li key={p.code} className="flex items-center justify-between">
                <span className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${colorOf(i)}`} />{p.name}</span>
                <span className="font-semibold">{p.count}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 border-t border-gray-100 pt-5"><HealthStatus /></div>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title={t('admin.overview.signups')}><SignupsChart data={data.signups} /></Panel>
        <Panel padded={false} title={t('admin.overview.recentPayments')}
          action={<Link to="/super-admin/payments" className="text-brand"><ArrowRight className="h-4 w-4" /></Link>}>
          {data.recentPayments.length === 0 ? <EmptyState icon={CreditCard} title={t('admin.payments.empty')} /> : (
            <ul className="divide-y divide-gray-100">
              {data.recentPayments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{p.tenant || '—'}</p>
                    <p className="text-xs text-gray-500">{formatDate(p.createdAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{formatMoney(p.amount, p.currency, { decimals: 2 })}</p>
                    <Badge tone={p.status === 'succeeded' ? 'green' : p.status === 'refunded' ? 'blue' : 'red'}>{t(`paymentStatus.${p.status}`)}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
