import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, Store, X, Loader2, ArrowUpDown, ChevronDown } from 'lucide-react';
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
          {/* Unified search pill: live search + sort in one control */}
          <div className="group mt-8 flex max-w-2xl items-center rounded-full border border-gray-200 bg-white p-1.5 shadow-card transition duration-300 focus-within:border-gray-300 focus-within:shadow-float hover:shadow-float">
            <label className="flex min-w-0 flex-1 items-center gap-3 pl-4">
              {loading && text
                ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-brand" />
                : <Search className="h-5 w-5 shrink-0 text-gray-400 transition group-focus-within:text-ink" />}
              <input type="text" enterKeyHint="search" value={text} onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Escape') setText(''); }}
                placeholder={t('sf.directory.searchPh')} aria-label={t('sf.directory.searchPh')}
                className="h-11 min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-gray-400" />
              {text && (
                <button type="button" onClick={() => setText('')} aria-label={t('common.clear', 'Clear')}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500 transition hover:bg-gray-200 hover:text-ink">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>
            <span className="mx-2 h-7 w-px shrink-0 bg-gray-200" aria-hidden />
            <div className="relative shrink-0">
              <ArrowUpDown className="pointer-events-none absolute left-3.5 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-gray-500 sm:block" />
              <select value={params.get('sort') || 'recommended'} onChange={(e) => set({ sort: e.target.value === 'recommended' ? '' : e.target.value })} aria-label={t('sf.explore.sort')}
                className="h-11 cursor-pointer appearance-none rounded-full bg-transparent pl-4 pr-9 text-sm font-semibold text-ink outline-none transition hover:bg-gray-100 focus-visible:bg-gray-100 sm:pl-10">
                {SORTS.map((s) => <option key={s} value={s}>{t(`sf.directory.sorts.${s}`)}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
            </div>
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
