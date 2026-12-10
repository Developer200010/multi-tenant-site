import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Plus, Building2, Pencil, Trash2, ExternalLink, Wand2, Globe, FileClock, BedDouble, MapPin, Search, Lock, Sparkles, Store,
} from 'lucide-react';
import { StorefrontAvatar } from '../../../guest/storefront/StorefrontCard';
import { FirstStorefrontHero } from '../storefronts/Storefronts';
import { Button, Badge, FilterTabs, ConfirmDialog, PageLoader, useToast } from '../../../../components/ui';
import { propertiesApi } from '../../../../services/catalog';
import { getErrorMessage } from '../../../../services/api';
import { formatMoney } from '../../../../utils/format';
import { categoryIcon } from '../../../../utils/icons';
import { PageHeader, StatCard } from '../../../super-admin/components/AdminUI';

const name = (c, lng) => c?.name?.[lng] || c?.name?.en || '';

function StatusCell({ p }) {
  const { t } = useTranslation();
  if (p.status === 'published') {
    return p.adminHidden
      ? <Badge tone="red" dot>{t('properties.status.hidden')}</Badge>
      : <Badge tone="green" dot>{t('property.status.published')}</Badge>;
  }
  return (
    <div className="w-28">
      <Badge tone={p.setupComplete ? 'amber' : 'gray'} dot>{t(p.setupComplete ? 'property.status.draft' : 'properties.status.setup')}</Badge>
      <div className="mt-2 flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100">
          <div className="h-full rounded-full bg-brand-accent" style={{ width: `${p.progress}%` }} />
        </div>
        <span className="text-[11px] font-semibold text-gray-500">{p.progress}%</span>
      </div>
    </div>
  );
}

// Usage meter, e.g. "2 / 2 properties"
function Usage({ label, used, max }) {
  const { t } = useTranslation();
  const pct = max ? Math.min(100, Math.round((used / max) * 100)) : 0;
  return (
    <div className="min-w-36">
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="font-medium text-gray-600">{label}</span>
        <span className="font-semibold">{used} / {max ?? t('properties.unlimited')}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100">
        <div className={`h-full rounded-full ${max && used >= max ? 'bg-brand-accent' : 'bg-brand'}`} style={{ width: max ? `${pct}%` : '8%' }} />
      </div>
    </div>
  );
}

function FirstPropertyHero({ onAdd }) {
  const { t } = useTranslation();
  const steps = t('properties.empty.steps', { returnObjects: true });
  return (
    <div className="overflow-hidden rounded-3xl bg-white shadow-card">
      <div className="grid lg:grid-cols-[1.1fr_1fr]">
        <div className="p-8 sm:p-12">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-accent-light text-brand-accent"><Sparkles className="h-6 w-6" /></span>
          <h2 className="mt-5 font-display text-3xl font-semibold">{t('properties.empty.title')}</h2>
          <p className="mt-3 max-w-md text-gray-600">{t('properties.empty.text')}</p>
          <ol className="mt-6 space-y-3">
            {Array.isArray(steps) && steps.map((s, i) => (
              <li key={s} className="flex items-center gap-3 text-sm">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-light text-xs font-bold text-brand">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <Button onClick={onAdd} variant="accent" size="lg" className="mt-8"><Plus className="h-5 w-5" /> {t('properties.addFirst')}</Button>
        </div>
        <div className="relative hidden min-h-80 lg:block">
          <img src="https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=70" alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-linear-to-r from-white via-white/10 to-transparent" />
        </div>
      </div>
    </div>
  );
}

// Owner → Properties: every listing in a table, with plan usage and the entry point to the "add property" wizard.
export default function Properties() {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage === 'en' ? 'en' : 'it';
  const toast = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [sfFilter, setSfFilter] = useState('');
  const [q, setQ] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => propertiesApi.list().then(setData).catch((err) => setError(getErrorMessage(err))), []);
  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    return data.items.filter((p) => (filter === 'all' || (filter === 'published' ? p.status === 'published' : p.status !== 'published'))
      && (!sfFilter || (sfFilter === 'none' ? !p.storefront : String(p.storefront?.id) === sfFilter))
      && (!needle || [p.name, p.city, p.region, name(p.category, lng), name(p.subcategory, lng)].some((v) => v?.toLowerCase().includes(needle))));
  }, [data, filter, sfFilter, q, lng]);

  if (error) return <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>;
  if (!data) return <PageLoader />;

  const { items, limits, storefronts = [] } = data;
  const atLimit = limits.properties.max !== null && limits.properties.used >= limits.properties.max;
  const add = () => {
    if (!storefronts.length) { toast(t('sf.needStorefront'), 'info'); navigate('/owner/storefronts/new'); return; }
    if (atLimit) { toast(t('properties.limitReached', { max: limits.properties.max }), 'error'); return; }
    navigate(`/owner/properties/new${sfFilter && sfFilter !== 'none' ? `?storefront=${sfFilter}` : ''}`);
  };
  const open = (p) => navigate(p.setupComplete ? `/owner/properties/${p.id}` : `/owner/properties/${p.id}/setup`);
  const published = items.filter((p) => p.status === 'published').length;

  const remove = async () => {
    setBusy(true);
    try {
      await propertiesApi.remove(toDelete.id);
      toast(t('properties.deleted', { name: toDelete.name }), 'success');
      setToDelete(null);
      load();
    } catch (err) {
      toast(getErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const tabs = [
    { value: 'all', label: `${t('properties.filter.all')} · ${items.length}` },
    { value: 'published', label: `${t('properties.filter.published')} · ${published}` },
    { value: 'draft', label: `${t('properties.filter.draft')} · ${items.length - published}` },
  ];

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <PageHeader
        title={t('properties.title')}
        subtitle={t('properties.subtitle')}
        actions={items.length > 0 && (
          <Button onClick={add} variant="accent" title={atLimit ? t('properties.limitReached', { max: limits.properties.max }) : undefined}>
            {atLimit ? <Lock className="h-4 w-4" /> : <Plus className="h-4 w-4" />} {t('properties.add')}
          </Button>
        )}
      />

      {items.length === 0 && storefronts.length === 0 ? (
        <>
          <div className="mb-5 flex items-center gap-3 rounded-2xl border border-brand/20 bg-brand-light/60 p-4 text-sm text-brand-dark">
            <Store className="h-4 w-4 shrink-0" /> {t('sf.storefrontFirst')}
          </div>
          <FirstStorefrontHero />
        </>
      ) : items.length === 0 ? <FirstPropertyHero onAdd={add} /> : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Building2} label={t('properties.stats.total')} value={items.length} />
            <StatCard icon={Globe} tone="green" label={t('properties.stats.published')} value={published} hint={t('properties.stats.publishedHint')} />
            <StatCard icon={FileClock} tone="amber" label={t('properties.stats.drafts')} value={items.length - published} hint={t('properties.stats.draftsHint')} />
            <div className="rounded-2xl bg-white p-5 shadow-card">
              <p className="text-sm font-medium text-gray-500">{t('properties.stats.plan', { plan: limits.plan ? t(`plans.items.${limits.plan}.name`) : '—' })}</p>
              <div className="mt-3 space-y-3">
                <Usage label={t('properties.stats.properties')} used={limits.properties.used} max={limits.properties.max} />
                <Usage label={t('properties.stats.rooms')} used={limits.rooms.used} max={limits.rooms.max} />
              </div>
            </div>
          </div>

          {atLimit && (
            <div className="mb-4 flex items-center gap-3 rounded-2xl border border-brand/20 bg-brand-light/60 p-4 text-sm text-brand-dark">
              <Lock className="h-4 w-4 shrink-0" /> {t('properties.limitBanner', { max: limits.properties.max })}
            </div>
          )}

          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <FilterTabs tabs={tabs} value={filter} onChange={setFilter} />
            <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
            {storefronts.length > 0 && (
              <select value={sfFilter} onChange={(e) => setSfFilter(e.target.value)} aria-label={t('sf.filterBy')}
                className="rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/10 sm:w-56">
                <option value="">{t('sf.allStorefronts')}</option>
                {storefronts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                {items.some((p) => !p.storefront) && <option value="none">{t('sf.noStorefront')}</option>}
              </select>
            )}
            <label className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('properties.search')}
                className="w-full rounded-xl border border-gray-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/10" />
            </label>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl bg-white shadow-card">
            <div className="relative overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="whitespace-nowrap border-b border-gray-100 bg-gray-50/60 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-3">{t('properties.cols.property')}</th>
                    <th className="px-4 py-3">{t('sf.col')}</th>
                    <th className="px-4 py-3">{t('properties.cols.type')}</th>
                    <th className="px-4 py-3">{t('properties.cols.location')}</th>
                    <th className="px-4 py-3">{t('properties.cols.rooms')}</th>
                    <th className="px-4 py-3">{t('properties.cols.from')}</th>
                    <th className="px-4 py-3">{t('properties.cols.status')}</th>
                    <th className="px-4 py-3 text-right"><span className="sr-only">{t('common.actions')}</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {rows.length === 0 ? (
                    <tr><td colSpan={8} className="px-4 py-12 text-center text-gray-500">{t('properties.noMatch')}</td></tr>
                  ) : rows.map((p) => {
                    const Icon = categoryIcon(p.category?.icon);
                    return (
                      <tr key={p.id} onClick={() => open(p)} className="cursor-pointer transition hover:bg-sand/60">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            {p.cover
                              ? <img src={p.cover} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                              : <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-gray-100"><Building2 className="h-5 w-5 text-gray-400" /></span>}
                            <div className="min-w-0">
                              <p className="max-w-48 truncate font-semibold">{p.name}</p>
                              <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
                                title={t(p.status === 'published' ? 'property.viewLive' : 'property.preview')}
                                className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-brand hover:underline">
                                /p/{p.slug} <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                          {p.storefront ? (
                            <Link to={`/owner/storefronts/${p.storefront.id}`} className="flex items-center gap-2 whitespace-nowrap font-medium hover:text-brand hover:underline">
                              <StorefrontAvatar sf={p.storefront} className="h-6 w-6 text-[10px]" ring="ring-1 ring-gray-200" />
                              <span className="max-w-36 truncate">{p.storefront.name}</span>
                            </Link>
                          ) : (
                            <Link to={`/owner/properties/${p.id}`} className="whitespace-nowrap text-xs font-semibold text-amber-700 hover:underline">{t('sf.assign')}</Link>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {p.category ? (
                            <div className="flex items-start gap-2 whitespace-nowrap">
                              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                              <div>
                                <p className="font-medium">{name(p.category, lng)}</p>
                                {p.subcategory && <p className="text-xs text-gray-500">{name(p.subcategory, lng)}</p>}
                              </div>
                            </div>
                          ) : '—'}
                        </td>
                        <td className="px-4 py-3.5">
                          {p.city ? (
                            <div className="flex items-start gap-1.5 whitespace-nowrap">
                              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400" />
                              <div><p className="font-medium">{p.city}</p>{p.region && <p className="text-xs text-gray-500">{p.region}</p>}</div>
                            </div>
                          ) : <span className="text-gray-400">—</span>}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-start gap-1.5 whitespace-nowrap">
                            <BedDouble className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                            <div><p className="font-medium">{t('properties.unitsN', { count: p.rooms.units })}</p><p className="text-xs text-gray-500">{t('properties.typesN', { count: p.rooms.types })}</p></div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-semibold">{p.priceFrom ? formatMoney(p.priceFrom) : <span className="font-normal text-gray-400">—</span>}</td>
                        <td className="px-4 py-3.5"><StatusCell p={p} /></td>
                        <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                            {p.setupComplete ? (
                              <Button as={Link} to={`/owner/properties/${p.id}`} size="sm" variant="secondary"><Pencil className="h-3.5 w-3.5" /> {t('common.edit')}</Button>
                            ) : (
                              <Button as={Link} to={`/owner/properties/${p.id}/setup`} size="sm" variant="accent"><Wand2 className="h-3.5 w-3.5" /> {t('properties.continue')}</Button>
                            )}
                            <button onClick={() => setToDelete(p)} className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600" title={t('common.delete')} aria-label={t('common.delete')}>
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={remove}
        loading={busy}
        title={t('properties.deleteTitle')}
        message={t('properties.deleteText', { name: toDelete?.name })}
        confirmText={toDelete?.name}
        confirmLabel={t('common.delete')}
      />
    </div>
  );
}
