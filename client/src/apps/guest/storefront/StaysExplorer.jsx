import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Search, SlidersHorizontal, X, Users, Star, Check, SearchX, Building2, Minus, Plus, MapPin } from 'lucide-react';
import StayCard from '../components/StayCard';
import { toCard } from '../data/cards';
import { publicApi } from '../../../services/catalog';
import { amenityIcon, categoryIcon } from '../../../utils/icons';
import { formatMoney } from '../../../utils/format';

const PAGE = 9;
const SORTS = ['recommended', 'priceAsc', 'priceDesc', 'rating', 'newest'];
const FILTER_KEYS = ['city', 'type', 'theme', 'amenities', 'stars', 'minPrice', 'maxPrice', 'guests'];
const list = (v) => (v ? v.split(',').filter(Boolean) : []);

function Chip({ active, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium transition
        ${active ? 'border-ink bg-ink text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'}`}>
      {children}
    </button>
  );
}

function CheckRow({ checked, onChange, children, count }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-lg px-1 py-1.5 text-sm text-gray-700 hover:text-ink">
      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${checked ? 'border-brand bg-brand text-white' : 'border-gray-300 bg-white'}`}>
        {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
      <input type="checkbox" className="sr-only" checked={checked} onChange={onChange} />
      <span className="flex-1">{children}</span>
      {count !== undefined && <span className="text-xs text-gray-400">{count}</span>}
    </label>
  );
}

// Slide-over panel with every filter. Changes apply instantly; the footer shows the live result count.
function FilterDrawer({ open, onClose, facets, params, set, toggleIn, total, clear, activeCount }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage === 'en' ? 'en' : 'it';
  const [price, setPrice] = useState({ min: '', max: '' });
  useEffect(() => {
    if (open) setPrice({ min: params.get('minPrice') || '', max: params.get('maxPrice') || '' });
  }, [open, params]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;

  const types = list(params.get('type'));
  const themes = list(params.get('theme'));
  const amenities = list(params.get('amenities'));
  const stars = params.get('stars') || '';
  const applyPrice = () => set({ minPrice: price.min, maxPrice: price.max });

  return createPortal(
    <div className="fixed inset-0 z-[70]">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label={t('sf.explore.filters')}
        className="absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-3xl bg-white shadow-2xl sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[420px] sm:rounded-none sm:rounded-l-3xl animate-fade-up">
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <h3 className="text-lg font-semibold">{t('sf.explore.filters')}</h3>
          <button onClick={onClose} className="rounded-full p-2 hover:bg-gray-100" aria-label={t('common.close')}><X className="h-5 w-5" /></button>
        </div>

        <div className="flex-1 space-y-7 overflow-y-auto px-6 py-5">
          <section>
            <h4 className="text-sm font-bold">{t('sf.explore.price')}</h4>
            {facets.price.max > 0 && (
              <p className="mt-1 text-xs text-gray-500">{t('sf.explore.priceRange', { min: formatMoney(facets.price.min), max: formatMoney(facets.price.max) })}</p>
            )}
            <div className="mt-3 flex items-end gap-2">
              {['min', 'max'].map((k) => (
                <label key={k} className="flex-1 text-xs text-gray-500">{t(`sf.explore.${k}`)}
                  <div className="relative mt-1">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">€</span>
                    <input inputMode="numeric" value={price[k]} onBlur={applyPrice} onKeyDown={(e) => e.key === 'Enter' && applyPrice()}
                      onChange={(e) => setPrice((p) => ({ ...p, [k]: e.target.value.replace(/\D/g, '') }))}
                      className="w-full rounded-xl border border-gray-300 py-2.5 pl-7 pr-3 text-sm text-ink outline-none focus:border-brand focus:ring-4 focus:ring-brand/10" />
                  </div>
                </label>
              ))}
            </div>
          </section>

          {facets.types.length > 0 && (
            <section>
              <h4 className="mb-2 text-sm font-bold">{t('sf.explore.type')}</h4>
              {facets.types.map((c) => {
                const Icon = categoryIcon(c.icon);
                return <CheckRow key={c.slug} checked={types.includes(c.slug)} onChange={() => toggleIn('type', c.slug)} count={c.count}><span className="inline-flex items-center gap-2"><Icon className="h-4 w-4 text-gray-500" />{c.name?.[lng]}</span></CheckRow>;
              })}
            </section>
          )}

          {facets.stars.length > 0 && (
            <section>
              <h4 className="mb-2 text-sm font-bold">{t('sf.explore.stars')}</h4>
              <div className="flex flex-wrap gap-2">
                {facets.stars.map((n) => String(n)).map((n) => (
                  <button key={n} type="button" onClick={() => set({ stars: stars === n ? '' : n })}
                    className={`flex items-center gap-1 rounded-xl border px-3.5 py-2 text-sm ${stars === n ? 'border-brand bg-brand-light font-semibold text-brand' : 'border-gray-300 hover:border-gray-500'}`}>
                    {n}{n !== '5' && '+'} <Star className="h-3.5 w-3.5 fill-sun text-sun" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {facets.themes.length > 0 && (
            <section>
              <h4 className="mb-2 text-sm font-bold">{t('sf.explore.themes')}</h4>
              {facets.themes.map((c) => {
                const Icon = categoryIcon(c.icon);
                return <CheckRow key={c.slug} checked={themes.includes(c.slug)} onChange={() => toggleIn('theme', c.slug)} count={c.count}><span className="inline-flex items-center gap-2"><Icon className="h-4 w-4 text-gray-500" />{c.name?.[lng]}</span></CheckRow>;
              })}
            </section>
          )}

          {facets.amenities.length > 0 && (
            <section>
              <h4 className="mb-2 text-sm font-bold">{t('sf.explore.amenities')}</h4>
              <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                {facets.amenities.slice(0, 16).map(({ key, count }) => {
                  const Icon = amenityIcon(key);
                  return <CheckRow key={key} checked={amenities.includes(key)} onChange={() => toggleIn('amenities', key)} count={count}><span className="inline-flex items-center gap-2"><Icon className="h-4 w-4 text-gray-500" />{t(`amenities.${key}`)}</span></CheckRow>;
                })}
              </div>
            </section>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-gray-100 px-6 py-4">
          <button type="button" onClick={clear} disabled={!activeCount} className="text-sm font-semibold underline disabled:text-gray-300 disabled:no-underline">{t('sf.explore.clearAll')}</button>
          <button type="button" onClick={onClose} className="rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-white hover:bg-black">
            {t('sf.explore.showN', { count: total ?? 0 })}
          </button>
        </div>
      </aside>
    </div>,
    document.body,
  );
}

// Guests stepper (popover)
function GuestsControl({ value, max, onChange }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const n = Number(value) || 0;
  const limit = Math.max(max || 0, 2);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className={`flex h-12 w-full items-center gap-2 rounded-2xl border bg-white px-4 text-sm font-medium transition sm:w-auto ${n ? 'border-brand text-brand' : 'border-gray-200 text-gray-700 hover:border-gray-400'}`}>
        <Users className="h-4 w-4" /> {n ? t('sf.explore.guestsN', { count: n }) : t('sf.explore.anyGuests')}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute left-0 z-40 mt-2 w-64 rounded-2xl bg-white p-4 shadow-float ring-1 ring-gray-100 sm:left-auto sm:right-0">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">{t('sf.explore.guests')}</span>
              <div className="flex items-center gap-3">
                <button type="button" disabled={n <= 0} onClick={() => onChange(n - 1 || '')} aria-label="-" className="rounded-full border border-gray-300 p-1.5 disabled:opacity-30"><Minus className="h-3.5 w-3.5" /></button>
                <span className="w-5 text-center text-sm font-semibold">{n}</span>
                <button type="button" disabled={n >= limit} onClick={() => onChange(n + 1)} aria-label="+" className="rounded-full border border-gray-300 p-1.5 disabled:opacity-30"><Plus className="h-3.5 w-3.5" /></button>
              </div>
            </div>
            {n > 0 && <button type="button" onClick={() => { onChange(''); setOpen(false); }} className="mt-3 text-xs font-semibold text-gray-500 underline">{t('sf.explore.reset')}</button>}
          </div>
        </>
      )}
    </div>
  );
}

// The storefront's own stays search: text search, guests, sort, quick location chips and a full filter drawer.
// State lives in the URL so results are shareable and survive back/forward.
export default function StaysExplorer({ slug, facets, totalStays }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage === 'en' ? 'en' : 'it';
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('q') || '');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [pages, setPages] = useState(1);

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true, preventScrollReset: true });
    setPages(1);
  };
  const toggleIn = (key, value) => {
    const cur = list(params.get(key));
    set({ [key]: (cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value]).join(',') });
  };

  // Debounced text search
  useEffect(() => {
    const id = setTimeout(() => { if (text !== (params.get('q') || '')) set({ q: text.trim() }); }, 350);
    return () => clearTimeout(id);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const query = useMemo(() => {
    const p = Object.fromEntries(params);
    return {
      storefront: slug, where: p.q, city: p.city, type: p.type, theme: p.theme, amenities: p.amenities, stars: p.stars,
      minPrice: p.minPrice, maxPrice: p.maxPrice, guests: p.guests, sort: p.sort, limit: Math.min(48, PAGE * pages),
    };
  }, [params, slug, pages]);
  const key = JSON.stringify(query);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    publicApi.properties(JSON.parse(key))
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && setData({ items: [], total: 0 }))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [key]);

  const activeCount = FILTER_KEYS.filter((k) => params.get(k)).length;
  const drawerCount = ['type', 'theme', 'amenities', 'stars', 'minPrice', 'maxPrice'].filter((k) => params.get(k)).length;
  const clear = () => { setText(''); set(Object.fromEntries([...FILTER_KEYS, 'q'].map((k) => [k, '']))); };
  const city = params.get('city') || '';
  const typeFacet = (slugValue) => facets.types.find((x) => x.slug === slugValue);
  const themeFacet = (slugValue) => facets.themes.find((x) => x.slug === slugValue);

  const pills = [
    ...list(params.get('type')).map((v) => ({ key: `type-${v}`, label: typeFacet(v)?.name?.[lng] || v, remove: () => toggleIn('type', v) })),
    ...list(params.get('theme')).map((v) => ({ key: `theme-${v}`, label: themeFacet(v)?.name?.[lng] || v, remove: () => toggleIn('theme', v) })),
    ...list(params.get('amenities')).map((v) => ({ key: `am-${v}`, label: t(`amenities.${v}`), remove: () => toggleIn('amenities', v) })),
    params.get('stars') && { key: 'stars', label: `${params.get('stars')}+ ★`, remove: () => set({ stars: '' }) },
    (params.get('minPrice') || params.get('maxPrice')) && {
      key: 'price', label: `€${params.get('minPrice') || 0} – ${params.get('maxPrice') ? `€${params.get('maxPrice')}` : '∞'}`, remove: () => set({ minPrice: '', maxPrice: '' }),
    },
  ].filter(Boolean);

  if (!totalStays) {
    return (
      <div className="rounded-3xl border-2 border-dashed border-gray-200 px-6 py-16 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-light text-brand"><Building2 className="h-7 w-7" /></span>
        <p className="mt-4 text-lg font-semibold">{t('sf.explore.comingSoon')}</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-gray-500">{t('sf.explore.comingSoonText')}</p>
      </div>
    );
  }

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-3xl bg-sand p-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('sf.explore.searchPh')} aria-label={t('sf.explore.searchPh')}
            className="h-12 w-full rounded-2xl border border-gray-200 bg-white pl-11 pr-4 text-sm outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10" />
        </label>
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <GuestsControl value={params.get('guests')} max={facets.maxGuests} onChange={(v) => set({ guests: v ? String(v) : '' })} />
          <button type="button" onClick={() => setDrawer(true)}
            className="relative flex h-12 items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 text-sm font-semibold transition hover:border-gray-400">
            <SlidersHorizontal className="h-4 w-4" /> {t('sf.explore.filters')}
            {drawerCount > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-white">{drawerCount}</span>}
          </button>
          <label className="col-span-2 sm:col-span-1">
            <span className="sr-only">{t('sf.explore.sort')}</span>
            <select value={params.get('sort') || 'recommended'} onChange={(e) => set({ sort: e.target.value === 'recommended' ? '' : e.target.value })}
              className="h-12 w-full rounded-2xl border border-gray-200 bg-white px-4 text-sm font-medium outline-none focus:border-brand">
              {SORTS.map((s) => <option key={s} value={s}>{t(`searchPage.sorts.${s}`)}</option>)}
            </select>
          </label>
        </div>
      </div>

      {/* Quick location chips */}
      {facets.cities.length > 1 && (
        <div className="scrollbar-none -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <Chip active={!city} onClick={() => set({ city: '' })}>{t('sf.explore.allLocations')}</Chip>
          {facets.cities.map((c) => (
            <Chip key={c.name} active={city.toLowerCase() === c.name.toLowerCase()} onClick={() => set({ city: city === c.name ? '' : c.name })}>
              <MapPin className="h-3.5 w-3.5" /> {c.name} <span className="opacity-60">{c.count}</span>
            </Chip>
          ))}
        </div>
      )}

      {/* Active filters + count */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <p className="mr-2 text-sm text-gray-600" aria-live="polite">
          {data ? t('sf.explore.resultsN', { count: data.total }) : t('common.loading')}
        </p>
        {pills.map((p) => (
          <button key={p.key} type="button" onClick={p.remove} className="inline-flex items-center gap-1 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand hover:brightness-95">
            {p.label} <X className="h-3 w-3" />
          </button>
        ))}
        {(activeCount > 0 || params.get('q')) && <button type="button" onClick={clear} className="text-xs font-semibold text-gray-500 underline hover:text-ink">{t('sf.explore.clearAll')}</button>}
      </div>

      {/* Results */}
      <div className="mt-6">
        {!data ? (
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => <div key={i} className="aspect-[4/3.6] animate-pulse rounded-2xl bg-gray-100" />)}
          </div>
        ) : data.items.length === 0 ? (
          <div className="flex flex-col items-center rounded-3xl border border-gray-200 px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100 text-gray-400"><SearchX className="h-6 w-6" /></span>
            <p className="mt-4 font-semibold">{t('sf.explore.noMatch')}</p>
            <p className="mt-1 max-w-sm text-sm text-gray-500">{t('sf.explore.noMatchText')}</p>
            <button type="button" onClick={clear} className="mt-5 rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white">{t('sf.explore.clearAll')}</button>
          </div>
        ) : (
          <>
            <div className={`grid gap-x-6 gap-y-10 transition sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-50' : ''}`}>
              {data.items.map((p) => <StayCard key={p.id} stay={{ ...toCard(p, lng, t), href: `/p/${p.slug}?from=${slug}` }} />)}
            </div>
            {data.total > data.items.length && (
              <div className="mt-10 text-center">
                <button type="button" onClick={() => setPages((n) => n + 1)} disabled={loading}
                  className="rounded-full border border-ink px-6 py-3 text-sm font-semibold transition hover:bg-ink hover:text-white disabled:opacity-50">
                  {t('sf.explore.showMore', { count: data.total - data.items.length })}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <FilterDrawer open={drawer} onClose={() => setDrawer(false)} facets={facets} params={params} set={set} toggleIn={toggleIn}
        total={data?.total} clear={clear} activeCount={drawerCount} />
    </div>
  );
}
