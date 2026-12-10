import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CreditCard, CircleCheck, Undo2, CircleX } from 'lucide-react';
import { Badge, Pagination, FilterTabs, EmptyState, Loader, useToast } from '../../../components/ui';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { formatDate, formatMoney } from '../../../utils/format';
import { PageHeader, StatCard } from '../components/AdminUI';

export default function Payments() {
  const { t } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'all';
  const page = Number(params.get('page')) || 1;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await adminApi.payments({ status, page, limit: 20 })); } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setLoading(false); }
  }, [status, page, toast]);
  useEffect(() => { load(); }, [load]);

  const totals = data?.totals || {};
  const tabs = ['all', 'succeeded', 'refunded', 'failed'].map((v) => ({ value: v, label: t(v === 'all' ? 'admin.owners.all' : `paymentStatus.${v}`), count: v === 'all' ? undefined : totals[v]?.count || 0 }));

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <PageHeader title={t('admin.payments.title')} subtitle={t('admin.payments.subtitle')} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard icon={CircleCheck} tone="green" label={t('paymentStatus.succeeded')} value={formatMoney(totals.succeeded?.amount || 0)} hint={t('admin.payments.count', { count: totals.succeeded?.count || 0 })} />
        <StatCard icon={Undo2} label={t('paymentStatus.refunded')} value={formatMoney(totals.refunded?.amount || 0)} hint={t('admin.payments.count', { count: totals.refunded?.count || 0 })} />
        <StatCard icon={CircleX} tone="accent" label={t('paymentStatus.failed')} value={totals.failed?.count || 0} hint={t('admin.payments.failedHint')} />
      </div>
      <div className="mb-4"><FilterTabs tabs={tabs} value={status} onChange={(v) => setParams(v === 'all' ? {} : { status: v }, { replace: true })} /></div>
      <div className="overflow-hidden rounded-2xl bg-white shadow-card">
        <div className="relative overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="border-b border-gray-100 bg-gray-50/60 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-3">{t('admin.payments.date')}</th><th className="px-5 py-3">{t('admin.owners.cols.property')}</th>
                <th className="px-5 py-3">{t('checkout.plan')}</th><th className="px-5 py-3">{t('admin.payments.card')}</th>
                <th className="px-5 py-3">{t('admin.payments.reference')}</th><th className="px-5 py-3">{t('admin.payments.status')}</th>
                <th className="px-5 py-3 text-right">{t('admin.payments.amount')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && !data ? <tr><td colSpan={7} className="py-16 text-center text-brand"><Loader /></td></tr>
                : data?.items.length === 0 ? <tr><td colSpan={7}><EmptyState icon={CreditCard} title={t('admin.payments.empty')} /></td></tr>
                : data.items.map((p) => (
                  <tr key={p._id}>
                    <td className="whitespace-nowrap px-5 py-3 text-gray-600">{formatDate(p.createdAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                    <td className="px-5 py-3">{p.tenant ? <Link to={`/super-admin/owners/${p.tenant.id}`} className="font-medium hover:underline">{p.tenant.name}</Link> : <span className="text-gray-400">{t('admin.payments.deleted')}</span>}</td>
                    <td className="px-5 py-3">{t(`plans.items.${p.plan}.name`)} · {t(`plans.${p.billingCycle}`)}</td>
                    <td className="px-5 py-3 font-mono text-xs uppercase">{p.card?.brand} •••• {p.card?.last4}</td>
                    <td className="px-5 py-3 font-mono text-xs text-gray-500">{p.reference}</td>
                    <td className="px-5 py-3">
                      <Badge tone={p.status === 'succeeded' ? 'green' : p.status === 'refunded' ? 'blue' : 'red'}>{t(`paymentStatus.${p.status}`)}</Badge>
                      {p.failureReason && <p className="mt-0.5 text-[11px] text-gray-500">{t(`checkout.errors.${p.failureReason}`, { defaultValue: p.failureReason })}</p>}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold">{formatMoney(p.amount, p.currency, { decimals: 2 })}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {data && <div className="border-t border-gray-100 px-4"><Pagination page={data.page} pages={data.pages} total={data.total} onChange={(pg) => setParams({ ...(status !== 'all' && { status }), page: String(pg) })} /></div>}
      </div>
    </div>
  );
}
