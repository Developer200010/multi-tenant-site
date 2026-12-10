import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Building2, Check, Eye } from 'lucide-react';
import { Button, Badge, Pagination, SearchInput, FilterTabs, EmptyState, Loader, Select, useToast } from '../../../components/ui';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { formatDate } from '../../../utils/format';
import { PageHeader, OwnerStatusBadge, Initials, ConsentBadge } from '../components/AdminUI';
import OwnerFormModal from '../components/OwnerFormModal';

const TABS = ['all', 'pending_review', 'active', 'pending_payment', 'suspended', 'rejected'];

export default function Owners() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'all';
  const q = params.get('q') || '';
  const plan = params.get('plan') || '';
  const page = Number(params.get('page')) || 1;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [plans, setPlans] = useState([]);
  useEffect(() => { adminApi.plans().then((d) => setPlans(d.items)).catch(() => {}); }, []);
  const [approving, setApproving] = useState(null);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v && v !== 'all' ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await adminApi.owners({ status, q, plan, page, limit: 15 }));
    } catch (err) {
      toast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [status, q, plan, page, toast]);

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

  const counts = data?.counts || {};
  const totalAll = Object.values(counts).reduce((a, b) => a + b, 0);
  const tabs = TABS.map((s) => ({ value: s, label: t(s === 'all' ? 'admin.owners.all' : `ownerStatus.${s}`), count: s === 'all' ? totalAll : counts[s] || 0 }));

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <PageHeader
        title={t('admin.owners.title')}
        subtitle={t('admin.owners.subtitle')}
        actions={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> {t('admin.owners.add')}</Button>}
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs tabs={tabs} value={status} onChange={(v) => update({ status: v })} />
        <div className="flex gap-2">
          <SearchInput className="w-full lg:w-72" value={q} onChange={(v) => update({ q: v })} placeholder={t('admin.owners.search')} />
          <Select className="w-40" value={plan} onChange={(e) => update({ plan: e.target.value })} placeholder={t('admin.owners.allPlans')}
            options={plans.map((p) => ({ value: p.code, label: p.name }))} />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-card">
        <div className="relative overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="border-b border-gray-100 bg-gray-50/60 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-3">{t('admin.owners.cols.owner')}</th>
                <th className="px-5 py-3">{t('admin.owners.cols.property')}</th>
                <th className="px-5 py-3">{t('admin.owners.cols.plan')}</th>
                <th className="px-5 py-3">{t('admin.owners.cols.status')}</th>
                <th className="px-5 py-3">{t('admin.owners.cols.listing')}</th>
                <th className="px-5 py-3">{t('consent.column')}</th>
                <th className="px-5 py-3">{t('admin.owners.cols.joined')}</th>
                <th className="px-5 py-3 text-right"><span className="sr-only">{t('common.actions')}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && !data ? (
                <tr><td colSpan={8} className="py-16 text-center text-brand"><Loader /></td></tr>
              ) : data?.items.length === 0 ? (
                <tr><td colSpan={8}>
                  <EmptyState icon={Building2} title={t('admin.owners.emptyTitle')} text={q ? t('admin.owners.emptySearch') : t('admin.owners.emptyText')} />
                </td></tr>
              ) : data.items.map((o) => (
                <tr key={o.id} onClick={() => navigate(`/super-admin/owners/${o.id}`)} className={`cursor-pointer transition hover:bg-sand/60 ${loading ? 'opacity-60' : ''}`}>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <Initials first={o.owner?.firstName} last={o.owner?.lastName} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{o.owner ? `${o.owner.firstName} ${o.owner.lastName}` : '—'}</p>
                        <p className="truncate text-xs text-gray-500">{o.owner?.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      {o.property?.cover
                        ? <img src={o.property.cover} alt="" className="h-9 w-12 rounded-lg object-cover" />
                        : <span className="flex h-9 w-12 items-center justify-center rounded-lg bg-gray-100"><Building2 className="h-4 w-4 text-gray-400" /></span>}
                      <div className="min-w-0">
                        <p className="max-w-48 truncate font-medium">{o.name}</p>
                        <p className="text-xs text-gray-500">{o.property?.city || '—'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    {o.subscription?.plan ? (
                      <div>
                        <p className="font-medium">{o.subscription.planName || o.subscription.plan}</p>
                        <p className="text-xs text-gray-500">{o.subscription.complimentary ? t('admin.owners.complimentary') : t(`plans.${o.subscription.billingCycle}`)}</p>
                      </div>
                    ) : <span className="text-gray-400">—</span>}
                  </td>
                  <td className="px-5 py-3.5"><OwnerStatusBadge status={o.status} /></td>
                  <td className="px-5 py-3.5">
                    {o.propertyCount === 0 ? <span className="text-xs text-gray-400">{t('admin.owners.noListings')}</span> : (
                      <div>
                        <Badge tone={o.publishedCount ? 'green' : 'gray'}>{t('admin.owners.listingsLive', { live: o.publishedCount, total: o.propertyCount })}</Badge>
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-3.5"><ConsentBadge status={o.owner?.consent} /></td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-gray-600">{formatDate(o.createdAt)}</td>
                  <td className="px-5 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end gap-1">
                      {o.status === 'pending_review' && (
                        <button onClick={() => approve(o.id)} disabled={approving === o.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-green-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-60">
                          <Check className="h-3.5 w-3.5" /> {t('admin.approve')}
                        </button>
                      )}
                      <Link to={`/super-admin/owners/${o.id}`} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-ink" aria-label={t('admin.view')}>
                        <Eye className="h-4 w-4" />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && <div className="border-t border-gray-100 px-4"><Pagination page={data.page} pages={data.pages} total={data.total} onChange={(p) => update({ page: String(p) })} /></div>}
      </div>

      <OwnerFormModal open={creating} onClose={() => setCreating(false)} onSaved={(o) => { setCreating(false); navigate(`/super-admin/owners/${o.id}`); }} />
    </div>
  );
}
