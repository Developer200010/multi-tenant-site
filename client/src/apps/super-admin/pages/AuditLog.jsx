import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { History } from 'lucide-react';
import { Badge, Pagination, SearchInput, EmptyState, Loader, useToast } from '../../../components/ui';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { formatDate } from '../../../utils/format';
import { PageHeader } from '../components/AdminUI';

const tone = (action) => (/delete|reject|suspend|hide/.test(action) ? 'red' : /approve|create|reactivate|activate/.test(action) ? 'green' : 'gray');

export default function AuditLog() {
  const { t } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const page = Number(params.get('page')) || 1;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await adminApi.audit({ q, page })); } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setLoading(false); }
  }, [q, page, toast]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <PageHeader title={t('admin.audit.title')} subtitle={t('admin.audit.subtitle')}
        actions={<SearchInput className="w-72" value={q} onChange={(v) => setParams(v ? { q: v } : {}, { replace: true })} placeholder={t('admin.audit.search')} />} />
      <div className="overflow-hidden rounded-2xl bg-white shadow-card">
        <div className="relative overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="border-b border-gray-100 bg-gray-50/60 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr><th className="px-5 py-3">{t('admin.payments.date')}</th><th className="px-5 py-3">{t('admin.audit.action')}</th><th className="px-5 py-3">{t('admin.audit.target')}</th><th className="px-5 py-3">{t('admin.audit.actor')}</th><th className="px-5 py-3">{t('admin.audit.details')}</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && !data ? <tr><td colSpan={5} className="py-16 text-center text-brand"><Loader /></td></tr>
                : data?.items.length === 0 ? <tr><td colSpan={5}><EmptyState icon={History} title={t('admin.audit.empty')} /></td></tr>
                : data.items.map((a) => (
                  <tr key={a._id}>
                    <td className="whitespace-nowrap px-5 py-3 text-gray-600">{formatDate(a.createdAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td>
                    <td className="px-5 py-3"><Badge tone={tone(a.action)}>{t(`audit.${a.action}`, { defaultValue: a.action })}</Badge></td>
                    <td className="max-w-64 truncate px-5 py-3">{a.targetLabel || '—'}</td>
                    <td className="px-5 py-3 text-gray-600">{a.actorEmail || '—'}</td>
                    <td className="max-w-72 truncate px-5 py-3 text-xs text-gray-500">{a.meta?.reason || a.meta?.changed?.join(', ') || (a.meta?.plan && `plan: ${a.meta.plan}`) || ''}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {data && <div className="border-t border-gray-100 px-4"><Pagination page={data.page} pages={data.pages} total={data.total} onChange={(pg) => setParams({ ...(q && { q }), page: String(pg) })} /></div>}
      </div>
    </div>
  );
}
