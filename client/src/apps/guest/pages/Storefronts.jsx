import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, Store } from 'lucide-react';
import { Pagination, EmptyState } from '../../../components/ui';
import { publicApi } from '../../../services/catalog';
import StorefrontCard, { StorefrontCardSkeleton } from '../storefront/StorefrontCard';

const SORTS = ['recommended', 'newest', 'name'];

// Directory of every live storefront (hosts' own pages)
export default function Storefronts() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('where') || '');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const query = params.toString();

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };

  useEffect(() => {
    const id = setTimeout(() => { if (text.trim() !== (params.get('where') || '')) set({ where: text.trim() }); }, 350);
    return () => clearTimeout(id);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setLoading(true);
    const p = Object.fromEntries(new URLSearchParams(query));
    publicApi.storefronts({ where: p.where, sort: p.sort, page: p.page, limit: 12 })
      .then(setData).catch(() => setData({ items: [], total: 0, page: 1, pages: 1 })).finally(() => setLoading(false));
  }, [query]);

  return (
    <div>
      <section className="bg-sand">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-accent">{t('sf.directory.eyebrow')}</p>
          <h1 className="mt-3 max-w-2xl font-display text-4xl font-semibold leading-tight sm:text-5xl">{t('sf.directory.title')}</h1>
          <p className="mt-3 max-w-xl text-gray-600">{t('sf.directory.text')}</p>
          <div className="mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row">
            <label className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('sf.directory.searchPh')} aria-label={t('sf.directory.searchPh')}
                className="h-12 w-full rounded-2xl border border-gray-200 bg-white pl-11 pr-4 text-sm shadow-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/10" />
            </label>
            <select value={params.get('sort') || 'recommended'} onChange={(e) => set({ sort: e.target.value === 'recommended' ? '' : e.target.value })} aria-label={t('sf.explore.sort')}
              className="h-12 rounded-2xl border border-gray-200 bg-white px-4 text-sm font-medium shadow-sm outline-none focus:border-brand">
              {SORTS.map((s) => <option key={s} value={s}>{t(`sf.directory.sorts.${s}`)}</option>)}
            </select>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {data && <p className="mb-6 text-sm text-gray-600">{t('sf.directory.count', { count: data.total })}</p>}
        {!data ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <StorefrontCardSkeleton key={i} />)}</div>
        ) : data.items.length === 0 ? (
          <div className="rounded-3xl border border-gray-200"><EmptyState icon={Store} title={t('sf.directory.empty')} text={t('sf.directory.emptyText')} /></div>
        ) : (
          <>
            <div className={`grid gap-6 transition sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-50' : ''}`}>
              {data.items.map((sf) => <StorefrontCard key={sf.id} sf={sf} />)}
            </div>
            <div className="mt-6"><Pagination page={data.page} pages={data.pages} total={data.total} onChange={(pg) => { set({ page: String(pg) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} /></div>
          </>
        )}
      </div>
    </div>
  );
}
