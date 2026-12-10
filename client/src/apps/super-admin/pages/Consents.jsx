import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FileCheck2, Eye, ShieldCheck, Users, UserRound, ExternalLink, FileText } from 'lucide-react';
import { Badge, Pagination, SearchInput, FilterTabs, EmptyState, Loader, useToast } from '../../../components/ui';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { formatDate } from '../../../utils/format';
import { PageHeader, StatCard, Initials } from '../components/AdminUI';

const dt = { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' };

// Terms of Service / Privacy Policy: every page view and every acceptance at signup.
export default function Consents() {
  const { t } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const type = params.get('type') || 'all';
  const doc = params.get('doc') || 'all';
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
    try {
      setData(await adminApi.consents({ type: type === 'all' ? undefined : type, doc: doc === 'all' ? undefined : doc, q, page, limit: 25 }));
    } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setLoading(false); }
  }, [type, doc, q, page, toast]);
  useEffect(() => { load(); }, [load]);

  const s = data?.stats;
  const typeTabs = ['all', 'accept', 'view'].map((v) => ({ value: v, label: t(`consent.filter.${v}`) }));
  const docTabs = ['all', 'terms', 'privacy'].map((v) => ({ value: v, label: v === 'all' ? t('consent.filter.allDocs') : t(`consent.${v}`) }));

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <PageHeader
        title={t('consent.pageTitle')}
        subtitle={t('consent.pageSubtitle')}
        actions={(
          <>
            <a href="/terms?from=admin" target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium hover:bg-gray-50">
              <FileText className="h-4 w-4" /> {t('consent.terms')} <ExternalLink className="h-3.5 w-3.5 text-gray-400" />
            </a>
            <a href="/privacy?from=admin" target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium hover:bg-gray-50">
              <ShieldCheck className="h-4 w-4" /> {t('consent.privacy')} <ExternalLink className="h-3.5 w-3.5 text-gray-400" />
            </a>
          </>
        )}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={FileCheck2} tone="green" label={t('consent.stats.acceptances')} value={s ? s.acceptances : '—'}
          hint={s && t('consent.stats.currentVersion', { version: s.versions.terms.version })} />
        <StatCard icon={Users} label={t('consent.stats.usersAccepted')} value={s ? `${s.usersAccepted}/${s.usersTotal}` : '—'}
          hint={s && t('consent.stats.usersHint', { count: s.usersTotal - s.usersAccepted })} />
        <StatCard icon={Eye} tone="accent" label={t('consent.stats.termsViews')} value={s ? s.termsViews : '—'}
          hint={s && t('consent.stats.privacyViews', { count: s.privacyViews })} />
        <StatCard icon={UserRound} tone="amber" label={t('consent.stats.views30d')} value={s ? s.views30d : '—'}
          hint={s && t('consent.stats.visitors30d', { count: s.visitors30d })} />
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-3">
          <FilterTabs tabs={typeTabs} value={type} onChange={(v) => update({ type: v })} />
          <FilterTabs tabs={docTabs} value={doc} onChange={(v) => update({ doc: v })} />
        </div>
        <SearchInput className="w-full lg:w-72" value={q} onChange={(v) => update({ q: v })} placeholder={t('consent.search')} />
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-card">
        <div className="relative overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="border-b border-gray-100 bg-gray-50/60 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-3">{t('consent.cols.event')}</th>
                <th className="px-5 py-3">{t('consent.cols.user')}</th>
                <th className="px-5 py-3">{t('consent.cols.source')}</th>
                <th className="px-5 py-3">{t('consent.ip')}</th>
                <th className="px-5 py-3">{t('consent.cols.when')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && !data ? <tr><td colSpan={5} className="py-16 text-center text-brand"><Loader /></td></tr>
                : data?.items.length === 0 ? <tr><td colSpan={5}><EmptyState icon={FileCheck2} title={t('consent.empty')} /></td></tr>
                : data.items.map((e) => (
                  <tr key={e.id} className={loading ? 'opacity-60' : ''}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${e.type === 'accept' ? 'bg-green-50 text-green-700' : 'bg-brand-light text-brand'}`}>
                          {e.type === 'accept' ? <FileCheck2 className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </span>
                        <div>
                          <p className="font-semibold">{t(`consent.event.${e.type}`, { doc: t(`consent.${e.doc}`) })}</p>
                          <p className="text-xs text-gray-500">v{e.version}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      {e.user ? (
                        <div className="flex items-center gap-3">
                          <Initials first={e.user.name.split(' ')[0]} last={e.user.name.split(' ')[1]} className="h-8 w-8 text-[11px]" />
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {e.user.tenant
                                ? <Link to={`/super-admin/owners/${e.user.tenant.id}`} className="hover:text-brand hover:underline">{e.user.name}</Link>
                                : e.user.name}
                              <Badge tone={e.user.role === 'owner' ? 'brand' : 'gray'} className="ml-2">{t(`nav.${e.user.role === 'owner' ? 'owner' : 'guest'}`)}</Badge>
                            </p>
                            <p className="truncate text-xs text-gray-500">{e.user.email}{e.user.tenant ? ` · ${e.user.tenant.name}` : ''}</p>
                          </div>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-2 text-gray-500">
                          <UserRound className="h-4 w-4" /> {t('consent.anonymous')}
                          {e.visitorId && <code className="text-[11px] text-gray-400">{e.visitorId.slice(0, 8)}</code>}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-gray-600">{e.source ? t(`consent.source.${e.source}`, { defaultValue: e.source }) : '—'}</td>
                    <td className="px-5 py-3 font-mono text-xs text-gray-500" title={e.userAgent}>{e.ip || '—'}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-gray-600">{formatDate(e.createdAt, dt)}</td>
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
