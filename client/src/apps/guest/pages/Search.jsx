import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SlidersHorizontal, Star, MapPin, X, ImageOff, SearchX, Check } from 'lucide-react';
import SearchBar from '../components/SearchBar';
import { Pagination, Select, EmptyState } from '../../../components/ui';
import { publicApi } from '../../../services/catalog';
import useCatalogMeta from '../../../hooks/useCatalogMeta';
import { formatMoney } from '../../../utils/format';
import { amenityIcon, categoryIcon } from '../../../utils/icons';

const list = (v) => (v ? v.split(',').filter(Boolean) : []);
const SORTS = ['recommended', 'priceAsc', 'priceDesc', 'rating', 'newest'];

function Check2({ checked, onChange, children, count }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm lg:py-1 text-gray-700 hover:text-ink">
      <span className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${checked ? 'border-brand bg-brand text-white' : 'border-gray-300 bg-white'}`}>
        {checked && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
      <input type="checkbox" className="sr-only" checked={checked} onChange={onChange} />
      <span className="flex-1">{children}</span>
      {count !== undefined && <span className="text-xs text-gray-400">{count}</span>}
    </label>
  );
}

function FilterGroup({ title, children }) {
  return (
    <div className="border-b border-gray-100 py-5 first:pt-0 last:border-0">
      <h3 className="mb-3 text-sm font-bold">{title}</h3>
      {children}
    </div>
  );
}

function Filters({ meta, params, set, toggleIn }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage === 'en' ? 'en' : 'it';
  const types = list(params.get('type'));
  const themes = list(params.get('theme'));
  const amenities = list(params.get('amenities'));
  const stars = params.get('stars') || '';
  const [price, setPrice] = useState({ min: params.get('minPrice') || '', max: params.get('maxPrice') || '' });

  return (
    <div>
      <FilterGroup title={t('searchPage.filters.price')}>
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); set({ minPrice: price.min, maxPrice: price.max }); }}>
          <label className="flex-1 text-xs text-gray-500">{t('searchPage.filters.min')}
            <input inputMode="numeric" value={price.min} onChange={(e) => setPrice((p) => ({ ...p, min: e.target.value.replace(/\D/g, '') }))} placeholder="€ 0" className="mt-1 w-full rounded-lg border border-gray-300 px-2.5 py-2 text-sm text-ink outline-none focus:border-brand" />
          </label>
          <label className="flex-1 text-xs text-gray-500">{t('searchPage.filters.max')}
            <input inputMode="numeric" value={price.max} onChange={(e) => setPrice((p) => ({ ...p, max: e.target.value.replace(/\D/g, '') }))} placeholder="€ 500+" className="mt-1 w-full rounded-lg border border-gray-300 px-2.5 py-2 text-sm text-ink outline-none focus:border-brand" />
          </label>
          <button type="submit" className="rounded-lg bg-ink px-3 py-2 text-sm font-semibold text-white">{t('searchPage.filters.go')}</button>
        </form>
      </FilterGroup>

      <FilterGroup title={t('searchPage.filters.type')}>
        {meta.types.map((c) => (
          <div key={c.id}>
            <Check2 checked={types.includes(c.slug)} onChange={() => toggleIn('type', c.slug)}><span className="font-medium">{c.name[lng]}</span></Check2>
            <div className="ml-6">
              {c.children.map((s) => <Check2 key={s.id} checked={types.includes(s.slug)} onChange={() => toggleIn('type', s.slug)}>{s.name[lng]}</Check2>)}
            </div>
          </div>
        ))}
      </FilterGroup>

      <FilterGroup title={t('searchPage.filters.stars')}>
        <div className="flex flex-wrap gap-2">
          {['3', '4', '5'].map((n) => (
            <button key={n} onClick={() => set({ stars: stars === n ? '' : n })}
              className={`flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm ${stars === n ? 'border-brand bg-brand-light font-semibold text-brand' : 'border-gray-300 hover:border-gray-500'}`}>
              {n}{n !== '5' && '+'} <Star className="h-3.5 w-3.5 fill-sun text-sun" />
            </button>
          ))}
        </div>
      </FilterGroup>

      <FilterGroup title={t('searchPage.filters.themes')}>
        {meta.themes.map((c) => {
          const Icon = categoryIcon(c.icon);
          return <Check2 key={c.id} checked={themes.includes(c.slug)} onChange={() => toggleIn('theme', c.slug)}><span className="inline-flex items-center gap-2"><Icon className="h-4 w-4 text-gray-500" />{c.name[lng]}</span></Check2>;
        })}
      </FilterGroup>

      <FilterGroup title={t('searchPage.filters.amenities')}>
        {[...meta.amenityGroups.popular, 'kitchen', 'balcony', 'garden', 'spa'].map((a) => {
          const Icon = amenityIcon(a);
          return <Check2 key={a} checked={amenities.includes(a)} onChange={() => toggleIn('amenities', a)}><span className="inline-flex items-center gap-2"><Icon className="h-4 w-4 text-gray-500" />{t(`amenities.${a}`)}</span></Check2>;
        })}
      </FilterGroup>
    </div>
  );
}

// Below lg: filters open in a drawer — bottom sheet on phones, side panel from the left on tablets/small desktops.
function FilterDrawer({ closing, onClose, activeFilters, onClear, total, loading, children }) {
  const { t } = useTranslation();

  useEffect(() => {
    const { overflow: prev, paddingRight: prevPad } = document.body.style;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth; // avoid layout jump on desktop
    document.body.style.overflow = 'hidden';
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.body.style.paddingRight = prevPad;
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-60" role="dialog" aria-modal="true" aria-label={t('searchPage.filters.title')}>
      <div onClick={() => onClose()} className={`absolute inset-0 bg-black/40 backdrop-blur-[2px] ${closing ? 'animate-fade-out' : 'animate-fade-in'}`} />
      <div className={`absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-3xl bg-white shadow-float
        md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-110 md:rounded-none md:rounded-l-3xl
        ${closing ? 'animate-sheet-down md:animate-slide-out-right' : 'animate-sheet-up md:animate-slide-in-right'}`}>
        <span className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-gray-300 md:hidden" aria-hidden />
        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-5 py-3.5 md:py-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <SlidersHorizontal className="h-5 w-5" /> {t('searchPage.filters.title')}
            {activeFilters > 0 && <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white">{activeFilters}</span>}
          </h2>
          <button type="button" onClick={() => onClose()} aria-label={t('searchPage.filters.close')}
            className="flex h-9 w-9 items-center justify-center rounded-full text-gray-600 transition hover:bg-gray-100 hover:text-ink">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
        <div className="flex shrink-0 items-center gap-3 border-t border-gray-100 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={onClear} disabled={activeFilters === 0}
            className="px-1 text-sm font-semibold text-ink underline underline-offset-4 disabled:text-gray-300 disabled:no-underline">
            {t('searchPage.filters.clear')}
          </button>
          <button type="button" onClick={() => onClose()}
            className={`flex-1 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white transition hover:brightness-110 ${loading ? 'opacity-70' : ''}`}>
            {t('searchPage.filters.show', { count: total })}
          </button>
        </div>
      </div>
    </div>
  );
}

function ResultCard({ p, lng, nights }) {
  const { t } = useTranslation();
  const savePct = p.compareAtFrom > p.priceFrom && p.priceFrom ? Math.round((1 - p.priceFrom / p.compareAtFrom) * 100) : 0;
  return (
    <Link to={`/p/${p.slug}`} className="group flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white transition hover:shadow-float sm:flex-row">
      {/* Image is absolutely positioned so its intrinsic size can't stretch the box past its aspect ratio */}
      <div className="relative aspect-16/10 shrink-0 overflow-hidden bg-gray-100 sm:aspect-auto sm:min-h-52 sm:w-64">
        {p.cover ? <img src={p.cover} alt={p.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          : <span className="flex h-full items-center justify-center text-gray-300"><ImageOff className="h-8 w-8" /></span>}
        {p.featured && <span className="absolute left-3 top-3 rounded-full bg-brand-accent px-2.5 py-1 text-[11px] font-bold text-white">{t('searchPage.featured')}</span>}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4 sm:flex-row sm:gap-4 sm:p-5">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-accent">{(p.subcategory || p.category)?.name?.[lng]}</p>
          <h3 className="mt-1 flex items-center gap-2 text-lg font-semibold group-hover:text-brand">
            <span className="truncate">{p.name}</span>
            {p.starRating > 0 && <span className="flex shrink-0">{Array.from({ length: p.starRating }, (_, i) => <Star key={i} className="h-3.5 w-3.5 fill-sun text-sun" />)}</span>}
          </h3>
          <p className="mt-1 flex items-center gap-1 text-sm text-gray-500"><MapPin className="h-3.5 w-3.5" />{[p.city, p.region].filter(Boolean).join(', ')}</p>
          {p.tagline && <p className="mt-2 line-clamp-2 text-sm text-gray-600">{p.tagline}</p>}
          <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5 sm:mt-3">
            {p.amenities.slice(0, 5).map((a, i) => {
              const Icon = amenityIcon(a);
              return <span key={a} className={`items-center gap-1 text-xs text-gray-600 ${i >= 3 ? 'hidden sm:inline-flex' : 'inline-flex'}`}><Icon className="h-3.5 w-3.5" />{t(`amenities.${a}`)}</span>;
            })}
          </div>
        </div>
        <div className="flex shrink-0 flex-row items-end justify-between gap-2 border-t border-gray-100 pt-3 sm:w-44 sm:flex-col sm:border-0 sm:pt-0 sm:text-right">
          {p.rating?.average > 0
            ? <span className="rounded-lg bg-brand px-2 py-1 text-sm font-bold text-white">{p.rating.average.toFixed(1)}</span>
            : <span className="rounded-lg bg-brand-light px-2 py-1 text-xs font-bold text-brand">{t('stay.new')}</span>}
          <div>
            {savePct > 0 && <p className="text-xs font-bold text-green-700">{t('stay.saveVsOta', { pct: savePct })}</p>}
            {p.priceFrom > 0 && (
              <>
                <p className="text-xs text-gray-500">{nights > 1 ? t('searchPage.nightsFrom', { count: nights }) : t('searchPage.from')}</p>
                <p className="text-xl font-bold sm:text-2xl">{formatMoney(p.priceFrom * Math.max(1, nights))}</p>
                <p className="text-xs text-gray-500">{t('searchPage.noFees')}</p>
              </>
            )}
            <span className="mt-2 inline-block rounded-xl bg-brand-accent px-4 py-2 text-sm font-semibold text-white">{t('searchPage.see')}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

export default function Search() {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage === 'en' ? 'en' : 'it';
  const meta = useCatalogMeta();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [drawer, setDrawer] = useState('closed'); // closed | open | closing
  const closeDrawer = useCallback(() => {
    setDrawer((d) => (d === 'open' ? 'closing' : d));
    setTimeout(() => setDrawer((d) => (d === 'closing' ? 'closed' : d)), 200);
  }, []);

  const where = params.get('where') || '';
  const guests = (Number(params.get('adults')) || 0) + (Number(params.get('children')) || 0);
  const checkIn = params.get('checkIn');
  const checkOut = params.get('checkOut');
  const nights = checkIn && checkOut ? Math.max(0, Math.round((new Date(checkOut) - new Date(checkIn)) / 86400000)) : 0;
  const query = params.toString();

  useEffect(() => {
    setLoading(true);
    const p = Object.fromEntries(new URLSearchParams(query));
    publicApi.properties({
      where: p.where, type: p.type, theme: p.theme, amenities: p.amenities, stars: p.stars, minPrice: p.minPrice, maxPrice: p.maxPrice,
      guests: guests || undefined, sort: p.sort, page: p.page, limit: 10,
    }).then(setData).catch(() => setData({ items: [], total: 0, page: 1, pages: 1 })).finally(() => setLoading(false));
  }, [query, guests]);

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next);
  };
  const toggleIn = (key, value) => {
    const cur = list(params.get(key));
    set({ [key]: (cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value]).join(',') });
  };
  const chipCls = 'inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1.5 text-xs font-medium transition hover:bg-gray-200';
  const activeFilters = ['type', 'theme', 'amenities', 'stars', 'minPrice', 'maxPrice'].filter((k) => params.get(k)).length;
  const clearFilters = () => set({ type: '', theme: '', amenities: '', stars: '', minPrice: '', maxPrice: '' });

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <SearchBar compact />

      {drawer !== 'closed' && (
        <FilterDrawer closing={drawer === 'closing'} onClose={closeDrawer} activeFilters={activeFilters} onClear={clearFilters}
          total={data?.total ?? 0} loading={loading}>
          {meta ? <Filters key={query} meta={meta} params={params} set={set} toggleIn={toggleIn} /> : <div className="h-64 animate-pulse rounded-xl bg-gray-100" />}
        </FilterDrawer>
      )}

      <div className="mx-auto mt-10 max-w-5xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {where ? t('searchPage.titleWhere', { count: data?.total ?? 0, where }) : t('searchPage.title', { count: data?.total ?? 0 })}
            </h1>
            <p className="mt-1 text-sm text-gray-500">{t('searchPage.subtitle')}</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button onClick={() => setDrawer('open')} aria-haspopup="dialog"
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition hover:shadow-card
                ${activeFilters > 0 ? 'border-ink bg-gray-50' : 'border-gray-300 hover:border-gray-500'}`}>
              <SlidersHorizontal className="h-4 w-4" /> {t('searchPage.filters.title')}
              {activeFilters > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[11px] font-bold text-white">{activeFilters}</span>}
            </button>
            <Select className="w-full min-w-0 sm:w-52" aria-label={t('searchPage.sort')} value={params.get('sort') || 'recommended'} onChange={(e) => set({ sort: e.target.value === 'recommended' ? '' : e.target.value })}
              options={SORTS.map((s) => ({ value: s, label: t(`searchPage.sorts.${s}`) }))} />
          </div>
        </div>

        {/* Quick theme chips — one-tap filtering without opening the drawer */}
        {meta?.themes?.length > 0 && (
          <div className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
            {meta.themes.map((c) => {
              const Icon = categoryIcon(c.icon);
              const on = list(params.get('theme')).includes(c.slug);
              return (
                <button key={c.id} onClick={() => toggleIn('theme', c.slug)} aria-pressed={on}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition
                    ${on ? 'border-ink bg-ink text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400 hover:text-ink'}`}>
                  <Icon className="h-4 w-4" />{c.name[lng]}
                </button>
              );
            })}
          </div>
        )}

        {activeFilters > 0 && meta && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {(params.get('minPrice') || params.get('maxPrice')) && (
              <button onClick={() => set({ minPrice: '', maxPrice: '' })} className={chipCls}>
                {params.get('minPrice') ? formatMoney(Number(params.get('minPrice'))) : formatMoney(0)} – {params.get('maxPrice') ? formatMoney(Number(params.get('maxPrice'))) : '∞'} <X className="h-3 w-3" />
              </button>
            )}
            {params.get('stars') && (
              <button onClick={() => set({ stars: '' })} className={chipCls}>
                {params.get('stars')}{params.get('stars') !== '5' && '+'} <Star className="h-3 w-3 fill-sun text-sun" /> <X className="h-3 w-3" />
              </button>
            )}
            {list(params.get('type')).map((slug) => {
              const c = meta.types.flatMap((x) => [x, ...x.children]).find((x) => x.slug === slug);
              return <button key={slug} onClick={() => toggleIn('type', slug)} className={chipCls}>{c?.name[lng] || slug} <X className="h-3 w-3" /></button>;
            })}
            {list(params.get('amenities')).map((a) => (
              <button key={a} onClick={() => toggleIn('amenities', a)} className={chipCls}>{t(`amenities.${a}`)} <X className="h-3 w-3" /></button>
            ))}
            <button onClick={clearFilters} className="ml-1 text-xs font-semibold text-ink underline underline-offset-4 hover:text-brand">{t('searchPage.filters.clear')}</button>
          </div>
        )}

        <div className="mt-6">

          {loading && !data ? (
            <div className="space-y-4">{[0, 1, 2].map((i) => <div key={i} className="h-52 animate-pulse rounded-2xl bg-gray-100" />)}</div>
          ) : data.items.length === 0 ? (
            <div className="rounded-2xl border border-gray-200">
              <EmptyState icon={SearchX} title={t('searchPage.emptyTitle')} text={t('searchPage.emptyText')}
                action={activeFilters > 0 && <button onClick={clearFilters} className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white">{t('searchPage.filters.clear')}</button>} />
            </div>
          ) : (
            <div className={`space-y-4 transition ${loading ? 'opacity-50' : ''}`}>
              {data.items.map((p) => <ResultCard key={p.id} p={p} lng={lng} nights={nights} />)}
              <Pagination page={data.page} pages={data.pages} total={data.total} onChange={(pg) => { set({ page: String(pg) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
