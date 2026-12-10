import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Users, Ban, RotateCcw, Trash2, FileCheck2, Plus, Pencil } from 'lucide-react';
import { Badge, Button, Modal, Pagination, SearchInput, FilterTabs, EmptyState, Loader, ConfirmDialog, useToast } from '../../../components/ui';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { formatDate } from '../../../utils/format';
import { PageHeader, Initials, ConsentBadge } from '../components/AdminUI';
import ConsentPanel from '../components/ConsentPanel';
import TravellerFormModal from '../components/TravellerFormModal';

export default function Travellers() {
  const { t } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'all';
  const q = params.get('q') || '';
  const page = Number(params.get('page')) || 1;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const [consentOf, setConsentOf] = useState(null); // { user, consent }
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v && v !== 'all' ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await adminApi.travellers({ status, q, page, limit: 20 })); } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setLoading(false); }
  }, [status, q, page, toast]);
  useEffect(() => { load(); }, [load]);

  const setStatus = async (u, s) => {
    try {
      await adminApi.updateTraveller(u.id, { status: s });
      setData((d) => ({ ...d, items: d.items.map((x) => (x.id === u.id ? { ...x, status: s } : x)) }));
      toast(t(s === 'suspended' ? 'admin.travellers.suspendedToast' : 'admin.travellers.activatedToast'), 'success');
    } catch (err) { toast(getErrorMessage(err), 'error'); }
  };

  const openConsent = async (u) => {
    setConsentOf({ user: u, consent: null });
    try { setConsentOf({ user: u, consent: await adminApi.travellerConsent(u.id) }); } catch (err) { toast(getErrorMessage(err), 'error'); setConsentOf(null); }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await adminApi.deleteTraveller(toDelete.id);
      setToDelete(null);
      toast(t('admin.travellers.deletedToast'), 'success');
      load();
    } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setBusy(false); }
  };

  const tabs = ['all', 'active', 'suspended'].map((v) => ({ value: v, label: t(v === 'all' ? 'admin.owners.all' : `userStatus.${v}`) }));

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <PageHeader title={t('admin.travellers.title')} subtitle={t('admin.travellers.subtitle')}
        actions={<Button onClick={() => setEditing(null)}><Plus className="h-4 w-4" /> {t('travellerAdmin.new')}</Button>} />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs tabs={tabs} value={status} onChange={(v) => update({ status: v })} />
        <SearchInput className="w-full lg:w-72" value={q} onChange={(v) => update({ q: v })} placeholder={t('admin.travellers.search')} />
      </div>
      <div className="overflow-hidden rounded-2xl bg-white shadow-card">
        <div className="relative overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="border-b border-gray-100 bg-gray-50/60 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-3">{t('admin.travellers.name')}</th>
                <th className="px-5 py-3">{t('admin.owners.cols.status')}</th>
                <th className="px-5 py-3">{t('common.language')}</th>
                <th className="px-5 py-3">{t('consent.column')}</th>
                <th className="px-5 py-3">{t('admin.owners.cols.joined')}</th>
                <th className="px-5 py-3">{t('admin.owners.detail.lastLogin')}</th>
                <th className="px-5 py-3 text-right"><span className="sr-only">{t('common.actions')}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && !data ? <tr><td colSpan={7} className="py-16 text-center text-brand"><Loader /></td></tr>
                : data?.items.length === 0 ? <tr><td colSpan={7}><EmptyState icon={Users} title={t('admin.travellers.empty')} /></td></tr>
                : data.items.map((u) => (
                  <tr key={u.id} className={loading ? 'opacity-60' : ''}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Initials first={u.firstName} last={u.lastName} />
                        <div><Link to={`/super-admin/travellers/${u.id}`} className="font-semibold hover:underline">{u.firstName} {u.lastName}</Link><p className="text-xs text-gray-500">{u.email}</p><p className="text-[11px] text-gray-400">{t('travellerAdmin.bookingsCount', { count: u.bookings?.total || 0 })}</p></div>
                      </div>
                    </td>
                    <td className="px-5 py-3"><Badge tone={u.status === 'active' ? 'green' : 'red'} dot>{t(`userStatus.${u.status}`)}</Badge></td>
                    <td className="px-5 py-3 uppercase text-gray-600">{u.language}</td>
                    <td className="px-5 py-3">
                      <button onClick={() => openConsent(u)} className="rounded-full transition hover:opacity-80" title={t('consent.title')}><ConsentBadge status={u.consent} /></button>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-gray-600">{formatDate(u.createdAt)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-gray-600">{u.lastLoginAt ? formatDate(u.lastLoginAt) : '—'}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        {u.status === 'active'
                          ? <button onClick={() => setStatus(u, 'suspended')} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" title={t('admin.suspend')}><Ban className="h-4 w-4" /></button>
                          : <button onClick={() => setStatus(u, 'active')} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" title={t('admin.reactivate')}><RotateCcw className="h-4 w-4" /></button>}
                        <button onClick={() => setEditing(u)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" title={t('common.edit')}><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => openConsent(u)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" title={t('consent.title')}><FileCheck2 className="h-4 w-4" /></button>
                        <button onClick={() => setToDelete(u)} className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600" title={t('common.delete')}><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {data && <div className="border-t border-gray-100 px-4"><Pagination page={data.page} pages={data.pages} total={data.total} onChange={(pg) => update({ page: String(pg) })} /></div>}
      </div>
      <Modal open={!!consentOf} onClose={() => setConsentOf(null)}
        title={consentOf ? `${t('consent.title')} — ${consentOf.user.firstName} ${consentOf.user.lastName}` : ''}>
        {consentOf?.consent ? <ConsentPanel consent={consentOf.consent} framed={false} /> : <div className="py-10 text-center text-brand"><Loader /></div>}
      </Modal>
      <TravellerFormModal open={editing !== undefined} traveller={editing} onClose={() => setEditing(undefined)}
        onSaved={() => { toast(t(editing ? 'admin.owners.updatedToast' : 'travellerAdmin.createdToast'), 'success'); load(); }} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} loading={busy}
        title={t('admin.travellers.deleteTitle')} message={t('admin.travellers.deleteText', { email: toDelete?.email })} confirmLabel={t('common.delete')} />
    </div>
  );
}
