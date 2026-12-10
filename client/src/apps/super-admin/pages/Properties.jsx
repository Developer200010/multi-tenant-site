import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Building2, ExternalLink, Eye, EyeOff, Sparkles, Store } from 'lucide-react';
import { Badge, Pagination, SearchInput, FilterTabs, EmptyState, Loader, useToast } from '../../../components/ui';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { formatMoney, formatDate } from '../../../utils/format';
import { PageHeader } from '../components/AdminUI';

export default function Properties() {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage === 'en' ? 'en' : 'it';
  const toast = useToast();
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
    try { setData(await adminApi.properties(query)); } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setLoading(false); }
  }, [filter, q, page, toast]);
  useEffect(() => { load(); }, [load]);

  const moderate = async (p, body, message) => {
    try {
      const res = await adminApi.moderateProperty(p.id, body);
      setData((d) => ({ ...d, items: d.items.map((x) => (x.id === p.id ? { ...x, ...res, live: x.live && !res.adminHidden } : x)) }));
      toast(message, 'success');
    } catch (err) {
      toast(getErrorMessage(err), 'error');
    }
  };

  const tabs = ['all', 'published', 'draft', 'featured', 'hidden'].map((v) => ({ value: v, label: t(`admin.properties.filters.${v}`) }));

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <PageHeader title={t('admin.properties.title')} subtitle={t('admin.properties.subtitle')} />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs tabs={tabs} value={filter} onChange={(v) => update({ filter: v })} />
        <SearchInput className="w-full lg:w-72" value={q} onChange={(v) => update({ q: v })} placeholder={t('admin.properties.search')} />
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-card">
        <div className="relative overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="border-b border-gray-100 bg-gray-50/60 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-3">{t('admin.owners.cols.property')}</th>
                <th className="px-5 py-3">{t('property.basics.type')}</th>
                <th className="px-5 py-3">{t('admin.properties.from')}</th>
                <th className="px-5 py-3">{t('admin.owners.cols.status')}</th>
                <th className="px-5 py-3">{t('admin.properties.updated')}</th>
                <th className="px-5 py-3 text-right"><span className="sr-only">{t('common.actions')}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && !data ? <tr><td colSpan={6} className="py-16 text-center text-brand"><Loader /></td></tr>
                : data?.items.length === 0 ? <tr><td colSpan={6}><EmptyState icon={Building2} title={t('admin.properties.empty')} /></td></tr>
                : data.items.map((p) => (
                  <tr key={p.id} className={loading ? 'opacity-60' : ''}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        {p.cover ? <img src={p.cover} alt="" className="h-11 w-14 rounded-lg object-cover" /> : <span className="flex h-11 w-14 items-center justify-center rounded-lg bg-gray-100"><Building2 className="h-4 w-4 text-gray-400" /></span>}
                        <div className="min-w-0">
                          <Link to={`/super-admin/owners/${p.tenantId}`} className="block max-w-56 truncate font-semibold hover:underline">{p.name}</Link>
                          <p className="text-xs text-gray-500">{p.city || '—'} · {t('admin.properties.photos', { count: p.photoCount })}</p>
                          {p.storefront && (
                            <Link to={`/super-admin/storefronts/${p.storefront.id}`} className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline">
                              <Store className="h-3 w-3" /> {p.storefront.name}
                            </Link>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-gray-600">{p.subcategory?.[lng] || p.category?.[lng] || '—'}</td>
                    <td className="px-5 py-3 font-medium">{p.priceFrom ? formatMoney(p.priceFrom) : '—'}</td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap gap-1">
                        {p.live ? <Badge tone="green" dot>{t('admin.properties.live')}</Badge> : p.status === 'published' ? <Badge tone="amber">{t('admin.properties.notLive')}</Badge> : <Badge>{t('property.status.draft')}</Badge>}
                        {p.adminHidden && <Badge tone="red">{t('admin.properties.hidden')}</Badge>}
                        {p.featured && <Badge tone="accent">{t('admin.properties.featured')}</Badge>}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-gray-600">{formatDate(p.updatedAt)}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => moderate(p, { featured: !p.featured }, t('admin.properties.featureToast'))} title={t(p.featured ? 'admin.properties.unfeature' : 'admin.properties.feature')}
                          className={`rounded-lg p-2 hover:bg-gray-100 ${p.featured ? 'text-brand-accent' : 'text-gray-500'}`}><Sparkles className="h-4 w-4" /></button>
                        <button onClick={() => moderate(p, { adminHidden: !p.adminHidden }, t(p.adminHidden ? 'admin.properties.unhiddenToast' : 'admin.properties.hiddenToast'))}
                          title={t(p.adminHidden ? 'admin.properties.unhide' : 'admin.properties.hide')} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                          {p.adminHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                        </button>
                        <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" title={t('admin.owners.detail.openPage')}><ExternalLink className="h-4 w-4" /></a>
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
