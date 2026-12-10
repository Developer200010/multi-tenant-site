import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft, ExternalLink, Eye, EyeOff, Sparkles, Building2, Mail, Phone, Globe, MapPin, Clock, Check, X, Inbox, Star,
} from 'lucide-react';
import { Button, Badge, PageLoader, EmptyState, useToast } from '../../../components/ui';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { formatDate, formatMoney } from '../../../utils/format';
import { Panel, InfoList, OwnerStatusBadge } from '../components/AdminUI';
import { StorefrontAvatar } from '../../guest/storefront/StorefrontCard';
import { SOCIALS } from '../../guest/storefront/SocialIcons';
import { StorefrontLiveBadges } from './Storefronts';

// Super Admin → one storefront: its branding & contact details first, then every property inside it.
export default function StorefrontDetail() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage === 'en' ? 'en' : 'it';
  const toast = useToast();
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => adminApi.storefront(id).then(setS).catch((err) => setError(getErrorMessage(err))), [id]);
  useEffect(() => { load(); }, [load]);

  const moderate = async (body, message) => {
    setBusy(true);
    try {
      const res = await adminApi.moderateStorefront(id, body);
      setS((x) => ({ ...x, ...res, live: x.live && !res.adminHidden }));
      toast(message, 'success');
    } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setBusy(false); }
  };
  const moderateProperty = async (p, body, message) => {
    try {
      const res = await adminApi.moderateProperty(p.id, body);
      setS((x) => ({ ...x, properties: x.properties.map((y) => (y.id === p.id ? { ...y, ...res, live: y.live && !res.adminHidden } : y)) }));
      toast(message, 'success');
    } catch (err) { toast(getErrorMessage(err), 'error'); }
  };

  if (error) return <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>;
  if (!s) return <PageLoader />;

  const c = s.contact || {};
  const loc = s.location || {};
  const socials = SOCIALS.filter((x) => s.socials?.[x.key]);

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <Link to="/super-admin/storefronts" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> {t('sf.admin.back')}
      </Link>

      {/* Banner */}
      <div className="overflow-hidden rounded-3xl bg-white shadow-card">
        <div className="relative h-40 bg-gray-100 sm:h-56">
          {s.slides?.[0] ? <img src={s.slides[0].url} alt="" className="h-full w-full object-cover" /> : <div className="h-full bg-linear-to-br from-brand to-brand-dark" />}
          {s.slides?.length > 1 && (
            <div className="absolute bottom-3 right-3 flex gap-1.5">
              {s.slides.slice(1, 5).map((sl) => <img key={sl._id} src={sl.url} alt="" className="h-12 w-16 rounded-lg object-cover ring-2 ring-white" />)}
            </div>
          )}
        </div>
        <div className="relative z-10 flex flex-col gap-4 px-6 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <StorefrontAvatar sf={s} className="-mt-12 h-24 w-24 text-3xl" ring="ring-[5px] ring-white" />
            <div>
              <h1 className="font-display text-3xl font-semibold">{s.name}</h1>
              <p className="text-sm text-gray-500">/s/{s.slug}{s.tagline && ` · ${s.tagline}`}</p>
              <div className="mt-2"><StorefrontLiveBadges s={s} /></div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" loading={busy} onClick={() => moderate({ featured: !s.featured }, t('admin.properties.featureToast'))}>
              <Sparkles className={`h-4 w-4 ${s.featured ? 'text-brand-accent' : ''}`} /> {t(s.featured ? 'admin.properties.unfeature' : 'admin.properties.feature')}
            </Button>
            <Button size="sm" variant="secondary" loading={busy} onClick={() => moderate({ adminHidden: !s.adminHidden }, t(s.adminHidden ? 'admin.properties.unhiddenToast' : 'admin.properties.hiddenToast'))}>
              {s.adminHidden ? <><Eye className="h-4 w-4" /> {t('admin.properties.unhide')}</> : <><EyeOff className="h-4 w-4" /> {t('admin.properties.hide')}</>}
            </Button>
            <Button as="a" href={`/s/${s.slug}`} target="_blank" rel="noreferrer" size="sm"><ExternalLink className="h-4 w-4" /> {t('sf.view')}</Button>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <Panel title={t('sf.tabs2.about')}>
            <p className="whitespace-pre-line text-sm leading-relaxed text-gray-700">{s.about || <span className="text-gray-400">—</span>}</p>
            {s.highlights?.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">{s.highlights.map((h) => <Badge key={h} tone="brand">{h}</Badge>)}</div>
            )}
          </Panel>

          <Panel padded={false} title={t('sf.admin.propertiesIn', { count: s.properties.length })}>
            {s.properties.length === 0 ? <EmptyState icon={Building2} title={t('sf.props.empty')} /> : (
              <ul className="divide-y divide-gray-100">
                {s.properties.map((p) => (
                  <li key={p.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {p.cover ? <img src={p.cover} alt="" className="h-14 w-20 shrink-0 rounded-lg object-cover" /> : <span className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg bg-gray-100"><Building2 className="h-5 w-5 text-gray-400" /></span>}
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{p.name}</p>
                        <p className="text-xs text-gray-500">
                          {[(p.subcategory || p.category)?.[lng], [p.city, p.region].filter(Boolean).join(', '), p.priceFrom ? `${t('sf.card.from')} ${formatMoney(p.priceFrom)}` : null, t('admin.properties.photos', { count: p.photoCount })].filter(Boolean).join(' · ')}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {p.live ? <Badge tone="green" dot>{t('admin.properties.live')}</Badge> : p.status === 'published' ? <Badge tone="amber">{t('admin.properties.notLive')}</Badge> : <Badge>{t('property.status.draft')}</Badge>}
                          {p.starRating > 0 && <Badge><Star className="h-3 w-3" /> {p.starRating}</Badge>}
                          {p.adminHidden && <Badge tone="red">{t('admin.properties.hidden')}</Badge>}
                          {p.featured && <Badge tone="accent">{t('admin.properties.featured')}</Badge>}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => moderateProperty(p, { featured: !p.featured }, t('admin.properties.featureToast'))} title={t(p.featured ? 'admin.properties.unfeature' : 'admin.properties.feature')}
                        className={`rounded-lg p-2 hover:bg-gray-100 ${p.featured ? 'text-brand-accent' : 'text-gray-500'}`}><Sparkles className="h-4 w-4" /></button>
                      <button onClick={() => moderateProperty(p, { adminHidden: !p.adminHidden }, t(p.adminHidden ? 'admin.properties.unhiddenToast' : 'admin.properties.hiddenToast'))}
                        title={t(p.adminHidden ? 'admin.properties.unhide' : 'admin.properties.hide')} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                        {p.adminHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                      </button>
                      <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" title={t('admin.owners.detail.openPage')}><ExternalLink className="h-4 w-4" /></a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title={t('sf.admin.owner')}>
            <InfoList items={[
              [t('sf.admin.business'), s.tenant ? <Link to={`/super-admin/owners/${s.tenant.id}`} className="text-brand hover:underline">{s.tenant.name}</Link> : '—'],
              s.tenant && [t('admin.owners.cols.status'), <OwnerStatusBadge status={s.tenant.status} />],
              s.tenant?.plan && [t('admin.owners.detail.subscription'), t(`plans.items.${s.tenant.plan}.name`)],
              s.owner && [t('sf.admin.contactPerson'), `${s.owner.firstName} ${s.owner.lastName}`],
              s.owner && [t('sf.contact.email'), s.owner.email],
            ]} />
          </Panel>

          <Panel title={t('sf.tabs2.contact')}>
            <ul className="space-y-2.5 text-sm">
              {c.phone && <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-gray-400" />{c.phone}</li>}
              {c.whatsapp && <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-green-600" />WhatsApp {c.whatsapp}</li>}
              {c.email && <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-gray-400" /><a href={`mailto:${c.email}`} className="break-all hover:underline">{c.email}</a></li>}
              {c.website && <li className="flex items-center gap-2"><Globe className="h-4 w-4 text-gray-400" /><a href={c.website} target="_blank" rel="noreferrer" className="break-all hover:underline">{c.website}</a></li>}
              {c.hours && <li className="flex items-center gap-2"><Clock className="h-4 w-4 text-gray-400" />{c.hours}</li>}
              {(loc.city || loc.address) && <li className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 text-gray-400" />{[loc.address, loc.postalCode, loc.city, loc.region].filter(Boolean).join(', ')}</li>}
              {!c.phone && !c.email && !c.whatsapp && !loc.city && <li className="text-gray-400">—</li>}
            </ul>
            {socials.length > 0 && (
              <div className="mt-4 flex gap-2">
                {socials.map(({ key, Icon, label }) => <a key={key} href={s.socials[key]} target="_blank" rel="noreferrer" aria-label={label} className="rounded-full border border-gray-200 p-2 hover:bg-gray-50"><Icon className="h-4 w-4" /></a>)}
              </div>
            )}
          </Panel>

          <Panel title={t('sf.checklistTitle')}>
            <div className="flex items-center justify-between text-xs font-semibold"><span>{t('sf.setupProgress')}</span><span>{s.progress}%</span></div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-brand-accent" style={{ width: `${s.progress}%` }} /></div>
            <ul className="mt-3 space-y-1.5 text-sm">
              {s.checklist.map((x) => (
                <li key={x.key} className="flex items-center gap-2">
                  {x.done ? <Check className="h-4 w-4 text-green-600" /> : <X className="h-4 w-4 text-red-500" />}
                  <span className={x.done ? 'text-gray-600' : 'font-medium'}>{t(`sf.checklist.${x.key}`)}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title={t('sf.admin.activity')}>
            <InfoList items={[
              [t('sf.admin.created'), formatDate(s.createdAt)],
              [t('sf.admin.published'), s.publishedAt ? formatDate(s.publishedAt) : '—'],
              [t('sf.admin.images'), s.slides?.length || 0],
              [t('sf.stats.messages'), <span className="inline-flex items-center gap-1"><Inbox className="h-3.5 w-3.5" />{s.inquiries.total}{s.inquiries.unread > 0 && ` (${t('sf.admin.unreadN', { count: s.inquiries.unread })})`}</span>],
            ]} />
          </Panel>
        </div>
      </div>
    </div>
  );
}
