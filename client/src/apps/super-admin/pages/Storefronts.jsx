import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Store, ExternalLink, Eye, EyeOff, Sparkles, Building2, Inbox, ChevronRight } from 'lucide-react';
import { Badge, Pagination, SearchInput, FilterTabs, EmptyState, Loader, useToast } from '../../../components/ui';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { formatDate } from '../../../utils/format';
import { PageHeader } from '../components/AdminUI';
import { StorefrontAvatar } from '../../guest/storefront/StorefrontCard';

export function StorefrontLiveBadges({ s }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap gap-1">
      {s.live ? <Badge tone="green" dot>{t('admin.properties.live')}</Badge>
        : s.status === 'published' ? <Badge tone="amber">{t('admin.properties.notLive')}</Badge>
          : <Badge>{t('sf.status.draft')}{s.progress !== undefined && ` · ${s.progress}%`}</Badge>}
      {s.adminHidden && <Badge tone="red">{t('admin.properties.hidden')}</Badge>}
      {s.featured && <Badge tone="accent">{t('admin.properties.featured')}</Badge>}
    </div>
  );
}

// Super Admin → Storefronts: every owner's storefront; click through to its detail and properties.
export default function Storefronts() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filter = params.get('filter') || 'all';
  const q = params.get('q') || '';
  const page = Number(params.get('page')) || 1;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v && v !== 'all' ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };

  const load = useCallback(async () => {
    setLoading(true);
    const query = { q, page, limit: 15 };
    if (filter === 'published' || filter === 'draft') query.status = filter;
    if (filter === 'hidden') query.hidden = 'true';
    if (filter === 'featured') query.featured = 'true';
    try { setData(await adminApi.storefronts(query)); } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setLoading(false); }
  }, [filter, q, page, toast]);
  useEffect(() => { load(); }, [load]);

  const moderate = async (s, body, message) => {
    try {
      const res = await adminApi.moderateStorefront(s.id, body);
      setData((d) => ({ ...d, items: d.items.map((x) => (x.id === s.id ? { ...x, ...res, live: x.live && !res.adminHidden } : x)) }));
      toast(message, 'success');
    } catch (err) {
      toast(getErrorMessage(err), 'error');
    }
  };

  const tabs = ['all', 'published', 'draft', 'featured', 'hidden'].map((v) => ({ value: v, label: t(`admin.properties.filters.${v}`) }));

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <PageHeader title={t('sf.admin.title')} subtitle={t('sf.admin.subtitle')} />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs tabs={tabs} value={filter} onChange={(v) => update({ filter: v })} />
        <SearchInput className="w-full lg:w-72" value={q} onChange={(v) => update({ q: v })} placeholder={t('sf.admin.search')} />
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-card">
        <div className="relative overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="border-b border-gray-100 bg-gray-50/60 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-3">{t('sf.col')}</th>
                <th className="px-5 py-3">{t('sf.admin.owner')}</th>
                <th className="px-5 py-3">{t('sf.admin.stays')}</th>
                <th className="px-5 py-3">{t('admin.owners.cols.status')}</th>
                <th className="px-5 py-3">{t('admin.properties.updated')}</th>
                <th className="px-5 py-3 text-right"><span className="sr-only">{t('common.actions')}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && !data ? <tr><td colSpan={6} className="py-16 text-center text-brand"><Loader /></td></tr>
                : data?.items.length === 0 ? <tr><td colSpan={6}><EmptyState icon={Store} title={t('sf.admin.empty')} /></td></tr>
                : data.items.map((s) => (
                  <tr key={s.id} onClick={() => navigate(`/super-admin/storefronts/${s.id}`)} className={`cursor-pointer transition hover:bg-sand/60 ${loading ? 'opacity-60' : ''}`}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="relative h-11 w-16 shrink-0">
                          {s.cover ? <img src={s.cover} alt="" className="h-11 w-16 rounded-lg object-cover" /> : <span className="flex h-11 w-16 items-center justify-center rounded-lg bg-gray-100"><Store className="h-4 w-4 text-gray-400" /></span>}
                          <StorefrontAvatar sf={s} className="absolute -bottom-1.5 -right-1.5 h-6 w-6 text-[9px]" ring="ring-2 ring-white" />
                        </div>
                        <div className="min-w-0">
                          <p className="max-w-56 truncate font-semibold">{s.name}</p>
                          <p className="text-xs text-gray-500">/s/{s.slug}{s.city && ` · ${s.city}`}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3" onClick={(e) => e.stopPropagation()}>
                      <Link to={`/super-admin/owners/${s.tenantId}`} className="font-medium hover:underline">{s.tenantName || '—'}</Link>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3">
                      <span className="inline-flex items-center gap-1.5"><Building2 className="h-4 w-4 text-gray-400" /><b>{s.publishedProperties}</b>/{s.properties}</span>
                      {s.inquiries > 0 && <span className="ml-3 inline-flex items-center gap-1 text-xs text-gray-500"><Inbox className="h-3.5 w-3.5" />{s.inquiries}</span>}
                    </td>
                    <td className="px-5 py-3"><StorefrontLiveBadges s={s} /></td>
                    <td className="whitespace-nowrap px-5 py-3 text-gray-600">{formatDate(s.updatedAt)}</td>
                    <td className="px-5 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1">
                        <button onClick={() => moderate(s, { featured: !s.featured }, t('admin.properties.featureToast'))} title={t(s.featured ? 'admin.properties.unfeature' : 'admin.properties.feature')}
                          className={`rounded-lg p-2 hover:bg-gray-100 ${s.featured ? 'text-brand-accent' : 'text-gray-500'}`}><Sparkles className="h-4 w-4" /></button>
                        <button onClick={() => moderate(s, { adminHidden: !s.adminHidden }, t(s.adminHidden ? 'admin.properties.unhiddenToast' : 'admin.properties.hiddenToast'))}
                          title={t(s.adminHidden ? 'admin.properties.unhide' : 'admin.properties.hide')} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                          {s.adminHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                        </button>
                        <a href={`/s/${s.slug}`} target="_blank" rel="noreferrer" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" title={t('sf.view')}><ExternalLink className="h-4 w-4" /></a>
                        <Link to={`/super-admin/storefronts/${s.id}`} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" title={t('sf.admin.details')}><ChevronRight className="h-4 w-4" /></Link>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {data && <div className="border-t border-gray-100 px-4"><Pagination page={data.page} pages={data.pages} total={data.total} onChange={(pg) => update({ page: String(pg) })} /></div>}
      </div>
    </div>
  );
}
