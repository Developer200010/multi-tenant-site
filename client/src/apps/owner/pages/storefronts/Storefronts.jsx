import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Plus, Store, Pencil, ExternalLink, Copy, Building2, Inbox, Images, LayoutTemplate, Share2, Sparkles, AlertTriangle, ImageOff,
} from 'lucide-react';
import { Button, Badge, PageLoader, useToast } from '../../../../components/ui';
import { storefrontsApi } from '../../../../services/catalog';
import { getErrorMessage } from '../../../../services/api';
import { PageHeader } from '../../../super-admin/components/AdminUI';
import { StorefrontAvatar } from '../../../guest/storefront/StorefrontCard';

export function useCopyStorefrontLink() {
  const { t } = useTranslation();
  const toast = useToast();
  return async (slug) => {
    const url = `${window.location.origin}/s/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      toast(t('sf.page.linkCopied'), 'success');
    } catch {
      toast(url, 'info');
    }
  };
}

export function StorefrontStatus({ sf }) {
  const { t } = useTranslation();
  if (sf.adminHidden) return <Badge tone="red" dot>{t('sf.status.hidden')}</Badge>;
  return sf.status === 'published' ? <Badge tone="green" dot>{t('sf.status.published')}</Badge> : <Badge tone="amber" dot>{t('sf.status.draft')}</Badge>;
}

// First-run explainer shown to owners without a storefront
export function FirstStorefrontHero() {
  const { t } = useTranslation();
  const perks = [
    { Icon: Images, key: 'carousel' },
    { Icon: LayoutTemplate, key: 'site' },
    { Icon: Building2, key: 'properties' },
    { Icon: Share2, key: 'share' },
  ];
  return (
    <div className="overflow-hidden rounded-3xl bg-white shadow-card">
      <div className="grid lg:grid-cols-[1.1fr_1fr]">
        <div className="p-8 sm:p-12">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-accent-light text-brand-accent"><Store className="h-6 w-6" /></span>
          <h2 className="mt-5 font-display text-3xl font-semibold">{t('sf.empty.title')}</h2>
          <p className="mt-3 max-w-md text-gray-600">{t('sf.empty.text')}</p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {perks.map(({ Icon, key }) => (
              <li key={key} className="flex items-start gap-3 text-sm">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand"><Icon className="h-4 w-4" /></span>
                <span className="pt-1.5 text-gray-700">{t(`sf.empty.perks.${key}`)}</span>
              </li>
            ))}
          </ul>
          <Button as={Link} to="/owner/storefronts/new" variant="accent" size="lg" className="mt-8"><Plus className="h-5 w-5" /> {t('sf.createFirst')}</Button>
        </div>
        <div className="relative hidden min-h-80 bg-sand lg:block">
          <div className="absolute inset-8 overflow-hidden rounded-2xl bg-white shadow-float">
            <img src="https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=70" alt="" className="h-44 w-full object-cover" />
            <div className="px-5">
              <span className="-mt-7 flex h-14 w-14 items-center justify-center rounded-full bg-brand font-display text-lg font-semibold text-white ring-4 ring-white">CS</span>
              <p className="mt-2 font-display text-xl font-semibold">Casa Sole</p>
              <p className="text-xs text-gray-500">@casa-sole · Cagliari</p>
              <div className="mt-4 flex gap-4 border-b border-gray-100 text-xs font-semibold text-gray-500">
                <span className="border-b-2 border-brand pb-2 text-ink">{t('sf.tabs.stays')}</span><span>{t('sf.tabs.about')}</span><span>{t('sf.tabs.contact')}</span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {['1566073771259-6a8506099945', '1582719508461-905c673771fd', '1571896349842-33c89424de2d'].map((id) => (
                  <img key={id} src={`https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=240&q=60`} alt="" className="aspect-square rounded-lg object-cover" />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Owner → Storefronts: every storefront as a "channel" card.
export default function Storefronts() {
  const { t } = useTranslation();
  const copy = useCopyStorefrontLink();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { storefrontsApi.list().then(setData).catch((err) => setError(getErrorMessage(err))); }, []);

  if (error) return <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>;
  if (!data) return <PageLoader />;
  const { items } = data;

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <PageHeader
        title={t('sf.title')}
        subtitle={t('sf.subtitle')}
        actions={items.length > 0 && <Button as={Link} to="/owner/storefronts/new" variant="accent"><Plus className="h-4 w-4" /> {t('sf.create')}</Button>}
      />

      {data.unassignedProperties > 0 && items.length > 0 && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{t('sf.unassigned', { count: data.unassignedProperties })} <Link to="/owner/properties" className="font-semibold underline">{t('sf.assignNow')}</Link></span>
        </div>
      )}

      {items.length === 0 ? <FirstStorefrontHero /> : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {items.map((sf) => (
            <article key={sf.id} className="flex flex-col overflow-hidden rounded-3xl bg-white shadow-card">
              <Link to={`/owner/storefronts/${sf.id}`} className="group relative block aspect-[16/7] overflow-hidden bg-gray-100">
                {sf.cover
                  ? <img src={sf.cover} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  : <span className="flex h-full flex-col items-center justify-center gap-1 text-xs text-gray-400"><ImageOff className="h-6 w-6" />{t('sf.noCarousel')}</span>}
                <span className="absolute right-3 top-3"><StorefrontStatus sf={sf} /></span>
              </Link>
              <div className="flex flex-1 flex-col px-5 pb-5">
                <div className="relative z-10 -mt-8 flex items-end justify-between">
                  <StorefrontAvatar sf={sf} className="h-16 w-16 text-xl" />
                  {sf.featured && <Badge tone="accent"><Sparkles className="h-3 w-3" /> {t('sf.card.featured')}</Badge>}
                </div>
                <h3 className="mt-3 truncate text-lg font-semibold">{sf.name}</h3>
                <a href={`/s/${sf.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 truncate text-xs text-gray-500 hover:text-brand hover:underline">
                  {window.location.host}/s/{sf.slug} <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-sand px-2 py-2.5"><dt className="text-[11px] text-gray-500">{t('sf.stats.stays')}</dt><dd className="font-bold">{sf.properties.published}/{sf.properties.total}</dd></div>
                  <div className="rounded-xl bg-sand px-2 py-2.5"><dt className="text-[11px] text-gray-500">{t('sf.stats.images')}</dt><dd className="font-bold">{sf.slides}</dd></div>
                  <Link to={`/owner/storefronts/${sf.id}?tab=messages`} className="rounded-xl bg-sand px-2 py-2.5 hover:bg-brand-light">
                    <dt className="text-[11px] text-gray-500">{t('sf.stats.messages')}</dt>
                    <dd className="flex items-center justify-center gap-1 font-bold">{sf.unreadInquiries > 0 ? <span className="text-brand-accent">{sf.unreadInquiries}</span> : <Inbox className="h-4 w-4 text-gray-400" />}</dd>
                  </Link>
                </dl>
                {sf.status !== 'published' && (
                  <div className="mt-4">
                    <div className="flex justify-between text-xs"><span className="font-medium text-gray-600">{t('sf.setupProgress')}</span><span className="font-semibold">{sf.progress}%</span></div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-brand-accent transition-all" style={{ width: `${sf.progress}%` }} /></div>
                  </div>
                )}
                <div className="mt-auto flex flex-wrap gap-2 pt-5">
                  <Button as={Link} to={`/owner/storefronts/${sf.id}`} size="sm" className="flex-1"><Pencil className="h-3.5 w-3.5" /> {t('sf.manage')}</Button>
                  <Button as="a" href={`/s/${sf.slug}`} target="_blank" rel="noreferrer" size="sm" variant="secondary"><ExternalLink className="h-3.5 w-3.5" /> {t(sf.status === 'published' ? 'sf.view' : 'sf.preview')}</Button>
                  <Button size="sm" variant="secondary" onClick={() => copy(sf.slug)} aria-label={t('sf.copyLink')} title={t('sf.copyLink')}><Copy className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
            </article>
          ))}
          <Link to="/owner/storefronts/new" className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-gray-300 text-gray-500 transition hover:border-brand hover:bg-white hover:text-brand">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-card"><Plus className="h-6 w-6" /></span>
            <span className="font-semibold">{t('sf.create')}</span>
            <span className="max-w-56 text-center text-xs">{t('sf.createHint')}</span>
          </Link>
        </div>
      )}
    </div>
  );
}
