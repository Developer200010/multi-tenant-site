import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Euro, CalendarCheck, BedDouble, Globe, PiggyBank, Check, ArrowRight, Copy, ExternalLink,
  PlaneLanding, PlaneTakeoff, Bot, Sparkles, CircleDashed, Building2, Plus, Pencil, Store, Inbox, ImageOff,
} from 'lucide-react';
import { StorefrontAvatar } from '../../guest/storefront/StorefrontCard';
import { PageLoader, Badge, useToast } from '../../../components/ui';
import { ownerApi } from '../../../services/auth';
import { getErrorMessage } from '../../../services/api';
import { formatMoney, formatDate, formatDay } from '../../../utils/format';

function greetingKey() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}

function Kpi({ icon: Icon, label, value, hint, accent }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-card">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">{label}</p>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${accent ? 'bg-brand-accent-light text-brand-accent' : 'bg-brand-light text-brand'}`}>
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-gray-500">{hint}</p>
    </div>
  );
}

function Panel({ title, action, children, className = '' }) {
  return (
    <section className={`rounded-2xl bg-white p-5 shadow-card sm:p-6 ${className}`}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// Next arrivals / departures with a link to each booking
function StayList({ items, dateKey, icon: Icon, emptyText }) {
  const { t } = useTranslation();
  if (!items?.length) return <Empty icon={Icon} text={emptyText} />;
  return (
    <ul className="divide-y divide-gray-100">
      {items.map((b) => (
        <li key={b.id}>
          <Link to={`/owner/bookings/${b.id}`} className="flex items-center gap-3 py-2.5 hover:bg-gray-50">
            <span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-light text-brand">
              <span className="text-[10px] font-bold uppercase leading-none">{formatDay(b[dateKey], { month: 'short' })}</span>
              <span className="text-sm font-bold leading-tight">{formatDay(b[dateKey], { day: 'numeric' })}</span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{b.guest}</span>
              <span className="block truncate text-xs text-gray-500">{b.property} · {b.room} · {t('bk.guestsCount', { count: b.guests })}</span>
            </span>
            {b.status === 'pending' && <Badge tone="amber">{t('bookingStatus.pending')}</Badge>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Empty({ icon: Icon, text }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-200 py-8 text-center">
      <Icon className="h-6 w-6 text-gray-300" />
      <p className="mt-2 max-w-[16rem] text-sm text-gray-500">{text}</p>
    </div>
  );
}

// Revenue chart. With no data, shows a faded preview curve behind an explanatory label.
function RevenueChart({ points = [] }) {
  const { t } = useTranslation();
  const empty = points.every((p) => !p);
  const data = empty ? [12, 18, 15, 26, 22, 34, 30, 42, 38, 52, 48, 60] : points;
  const max = Math.max(...data, 1);
  const w = 600, h = 180;
  const xy = data.map((v, i) => [(i / (data.length - 1)) * w, h - (v / max) * (h - 20) - 10]);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date();
    d.setMonth(d.getMonth() - 11 + i);
    return formatDate(d, { month: 'short' });
  });

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${w} ${h}`} className={`h-48 w-full ${empty ? 'opacity-25' : ''}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="rev" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--color-brand)" stopOpacity="0.25" />
            <stop offset="100%" stopColor="var(--color-brand)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2={w} y1={h * f} y2={h * f} stroke="#e5e7eb" strokeDasharray="4 4" />)}
        <path d={`${line} L${w},${h} L0,${h} Z`} fill="url(#rev)" />
        <path d={line} fill="none" stroke="var(--color-brand)" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-2 flex justify-between text-[11px] text-gray-400">
        {months.map((m, i) => <span key={i} className={i % 2 ? 'hidden sm:inline' : ''}>{m}</span>)}
      </div>
      {empty && (
        <div className="absolute inset-0 bottom-6 flex items-center justify-center">
          <p className="rounded-full bg-white px-4 py-2 text-sm font-medium text-gray-600 shadow-card">{t('dashboard.chartEmpty')}</p>
        </div>
      )}
    </div>
  );
}

function SourcesDonut({ direct = 0, booking = 0, airbnb = 0 }) {
  const { t } = useTranslation();
  const total = direct + booking + airbnb;
  const segs = [
    { key: 'direct', value: direct, color: 'var(--color-brand)' },
    { key: 'booking', value: booking, color: '#3b82f6' },
    { key: 'airbnb', value: airbnb, color: 'var(--color-brand-accent)' },
  ];
  const r = 52, c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex items-center gap-6">
      <svg viewBox="0 0 140 140" className="h-32 w-32 shrink-0 -rotate-90" aria-hidden="true">
        <circle cx="70" cy="70" r={r} fill="none" stroke="#f3f4f6" strokeWidth="16" />
        {total > 0 && segs.map((s) => {
          const len = (s.value / total) * c;
          const el = <circle key={s.key} cx="70" cy="70" r={r} fill="none" stroke={s.color} strokeWidth="16" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} />;
          offset += len;
          return el;
        })}
      </svg>
      <ul className="space-y-2.5 text-sm">
        {segs.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
            <span className="text-gray-600">{t(`dashboard.sources.${s.key}`)}</span>
            <span className="font-semibold">{total ? Math.round((s.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Dashboard() {
  const { t } = useTranslation();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    ownerApi.dashboard().then(setData).catch((err) => setError(getErrorMessage(err)));
  }, []);

  if (error) return <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>;
  if (!data) return <PageLoader />;

  const { tenant, owner, stats, onboarding, properties } = data;
  const storefronts = data.storefronts || { total: 0, items: [], unreadInquiries: 0 };
  const doneCount = onboarding.filter((s) => s.done).length;
  const progress = Math.round((doneCount / onboarding.length) * 100);
  const planName = tenant.subscription.planName || tenant.subscription.plan;

  const copyUrl = async (slug, prefix = 'p') => {
    const pageUrl = `${window.location.origin}/${prefix}/${slug}`;
    try {
      await navigator.clipboard.writeText(pageUrl);
      toast(t('dashboard.copied'), 'success');
    } catch {
      toast(pageUrl, 'info');
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 animate-fade-up">
      {/* Greeting */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{formatDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">
            {t(`dashboard.greeting.${greetingKey()}`, { name: owner.firstName })}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/owner/storefronts"
            className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-gray-50">
            <Store className="h-4 w-4" /> {t('sf.title')}
          </Link>
          <Link to="/owner/properties"
            className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-gray-50">
            <Building2 className="h-4 w-4" /> {t('dashboard.properties.manage')}
          </Link>
          <Link to={storefronts.total ? '/owner/properties/new' : '/owner/storefronts/new'}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-accent px-4 py-2.5 text-sm font-semibold text-white hover:brightness-95">
            <Plus className="h-4 w-4" /> {t(storefronts.total ? 'properties.add' : 'sf.create')}
          </Link>
        </div>
      </div>

      {/* Getting started */}
      {progress < 100 && (
        <section className="overflow-hidden rounded-2xl bg-brand text-white shadow-float">
          <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-sun"><Sparkles className="h-4 w-4" /> {t('dashboard.setup.eyebrow')}</p>
              <h2 className="mt-3 font-display text-2xl font-semibold">{t('dashboard.setup.title')}</h2>
              <p className="mt-2 text-sm text-white/75">{t('dashboard.setup.text')}</p>
              <div className="mt-6">
                <div className="flex justify-between text-xs font-semibold"><span>{t('dashboard.setup.progress', { done: doneCount, total: onboarding.length })}</span><span>{progress}%</span></div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full bg-sun transition-all duration-700" style={{ width: `${progress}%` }} />
                </div>
              </div>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2">
              {onboarding.map((s) => {
                const content = (
                  <>
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${s.done ? 'bg-sun text-brand-dark' : 'border-2 border-white/30'}`}>
                      {s.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    </span>
                    <span className={`flex-1 text-sm ${s.done ? 'text-white/60 line-through' : 'font-medium'}`}>{t(`dashboard.setup.items.${s.key}`)}</span>
                    {!s.done && <ArrowRight className="h-4 w-4 opacity-0 transition group-hover:opacity-100" />}
                  </>
                );
                return (
                  <li key={s.key}>
                    {s.done || !s.to
                      ? <div className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5">{content}</div>
                      : <Link to={s.to} className="group flex items-center gap-3 rounded-xl bg-white/10 px-3 py-2.5 transition hover:bg-white/20">{content}</Link>}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {/* Storefronts */}
      {storefronts.total === 0 ? (
        <section className="overflow-hidden rounded-2xl bg-white shadow-card">
          <div className="grid items-center gap-6 p-6 sm:p-8 md:grid-cols-[1fr_auto]">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-accent-light text-brand-accent"><Store className="h-6 w-6" /></span>
              <div>
                <h2 className="font-display text-2xl font-semibold">{t('sf.dash.emptyTitle')}</h2>
                <p className="mt-1 max-w-xl text-sm text-gray-600">{t('sf.dash.emptyText')}</p>
              </div>
            </div>
            <Link to="/owner/storefronts/new" className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-accent px-5 py-3 text-sm font-semibold text-white hover:brightness-95">
              <Plus className="h-4 w-4" /> {t('sf.createFirst')}
            </Link>
          </div>
        </section>
      ) : (
        <Panel title={t('sf.dash.title', { count: storefronts.total })}
          action={(
            <div className="flex items-center gap-3">
              {storefronts.unreadInquiries > 0 && <Badge tone="accent"><Inbox className="h-3 w-3" /> {t('sf.dash.unread', { count: storefronts.unreadInquiries })}</Badge>}
              <Link to="/owner/storefronts" className="text-sm font-semibold text-brand hover:underline">{t('dashboard.properties.viewAll')}</Link>
            </div>
          )}>
          <div className="scrollbar-none -mx-1 flex gap-4 overflow-x-auto px-1 pb-1">
            {storefronts.items.map((sf) => (
              <div key={sf.id} className="w-72 shrink-0 overflow-hidden rounded-2xl border border-gray-200">
                <Link to={`/owner/storefronts/${sf.id}`} className="block aspect-[16/7] bg-gray-100">
                  {sf.cover ? <img src={sf.cover} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-gray-300"><ImageOff className="h-6 w-6" /></span>}
                </Link>
                <div className="px-4 pb-4">
                  <div className="-mt-6 flex items-end justify-between">
                    <StorefrontAvatar sf={sf} className="h-12 w-12 text-sm" ring="ring-[3px] ring-white" />
                    {sf.status === 'published' ? <Badge tone="green" dot>{t('sf.status.published')}</Badge> : <Badge tone="amber" dot>{t('sf.status.draft')} · {sf.progress}%</Badge>}
                  </div>
                  <p className="mt-2 truncate font-semibold">{sf.name}</p>
                  <p className="truncate text-xs text-gray-500">{window.location.host}/s/{sf.slug} · {t('sf.card.stays', { count: sf.properties.total })}</p>
                  <div className="mt-3 flex gap-2">
                    <Link to={`/owner/storefronts/${sf.id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold hover:bg-gray-50"><Pencil className="h-3.5 w-3.5" /> {t('common.edit')}</Link>
                    <a href={`/s/${sf.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold hover:bg-gray-50"><ExternalLink className="h-3.5 w-3.5" /> {t('property.preview')}</a>
                    <button type="button" onClick={() => copyUrl(sf.slug, 's')} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-dark"><Copy className="h-3.5 w-3.5" /> {t('dashboard.copy')}</button>
                  </div>
                </div>
              </div>
            ))}
            <Link to="/owner/storefronts/new" className="flex w-48 shrink-0 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-gray-200 text-sm font-semibold text-gray-500 hover:border-brand hover:text-brand">
              <Plus className="h-5 w-5" /> {t('sf.create')}
            </Link>
          </div>
        </Panel>
      )}

      {stats.pendingRequests > 0 && (
        <Link to="/owner/bookings?scope=pending" className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-900 hover:bg-amber-100">
          <CalendarCheck className="h-5 w-5 shrink-0" />
          <span className="flex-1">{t('dashboard.pendingRequests', { count: stats.pendingRequests })}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi icon={Euro} label={t('dashboard.kpi.revenue')} value={formatMoney(stats.revenueMonth)} hint={t('dashboard.kpi.thisMonth')} />
        <Kpi icon={CalendarCheck} label={t('dashboard.kpi.bookings')} value={stats.bookingsMonth} hint={t('dashboard.kpi.thisMonth')} />
        <Kpi icon={BedDouble} label={t('dashboard.kpi.occupancy')} value={`${stats.occupancyRate}%`} hint={t('dashboard.kpi.next30')} />
        <Kpi icon={Globe} label={t('dashboard.kpi.direct')} value={`${stats.directShare}%`} hint={t('dashboard.kpi.directHint')} />
        <Kpi icon={PiggyBank} accent label={t('dashboard.kpi.saved')} value={formatMoney(stats.commissionSaved)} hint={t('dashboard.kpi.savedHint')} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title={t('dashboard.revenueTitle')} className="lg:col-span-2"
          action={<span className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">{t('dashboard.last12')}</span>}>
          <RevenueChart points={data.revenueByMonth} />
        </Panel>
        <Panel title={t('dashboard.sourcesTitle')}>
          <SourcesDonut direct={stats.bookingsMonth} />
          <p className="mt-5 rounded-xl bg-sand p-3 text-xs leading-relaxed text-gray-600">{t('dashboard.sourcesTip')}</p>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title={t('dashboard.arrivals')} action={<Link to="/owner/bookings" className="text-sm font-semibold text-brand hover:underline">{t('dashboard.properties.viewAll')}</Link>}>
          <StayList items={data.upcomingArrivals} dateKey="checkIn" icon={PlaneLanding} emptyText={t('dashboard.noArrivals')} />
        </Panel>
        <Panel title={t('dashboard.departures')}>
          <StayList items={data.upcomingDepartures} dateKey="checkOut" icon={PlaneTakeoff} emptyText={t('dashboard.noDepartures')} />
        </Panel>
        <Panel title={t('dashboard.concierge.title')}>
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-accent-light text-brand-accent"><Bot className="h-5 w-5" /></span>
            <p className="text-sm text-gray-600">{t('dashboard.concierge.ready')}</p>
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-sand px-3 py-2.5 text-xs text-gray-500">
            <CircleDashed className="h-4 w-4" /> {t('dashboard.concierge.soon')}
          </div>
        </Panel>
      </div>

      {/* Properties & their booking pages */}
      <Panel title={t('dashboard.properties.title', { count: properties.total })}
        action={<Link to="/owner/properties" className="text-sm font-semibold text-brand hover:underline">{t('dashboard.properties.viewAll')}</Link>}>
        {properties.total === 0 ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-accent-light text-brand-accent"><Building2 className="h-6 w-6" /></span>
            <p className="max-w-sm text-sm text-gray-600">{t('dashboard.properties.empty')}</p>
            <Link to="/owner/properties/new" className="inline-flex items-center gap-2 rounded-xl bg-brand-accent px-4 py-2.5 text-sm font-semibold text-white"><Plus className="h-4 w-4" /> {t('properties.addFirst')}</Link>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {properties.items.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {p.cover ? <img src={p.cover} alt="" className="h-11 w-14 shrink-0 rounded-lg object-cover" />
                    : <span className="flex h-11 w-14 shrink-0 items-center justify-center rounded-lg bg-gray-100"><Building2 className="h-4 w-4 text-gray-400" /></span>}
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 truncate font-semibold">
                      {p.name}
                      {p.status === 'published' ? <Badge tone="green" dot>{t('property.status.published')}</Badge> : <Badge tone="amber" dot>{t('property.status.draft')}</Badge>}
                    </p>
                    <p className="truncate text-xs text-gray-500">{window.location.host}/p/{p.slug}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Link to={p.setupComplete ? `/owner/properties/${p.id}` : `/owner/properties/${p.id}/setup`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold hover:bg-gray-50"><Pencil className="h-3.5 w-3.5" /> {t('common.edit')}</Link>
                  <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold hover:bg-gray-50"><ExternalLink className="h-3.5 w-3.5" /> {t('property.preview')}</a>
                  <button onClick={() => copyUrl(p.slug)} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-dark"><Copy className="h-3.5 w-3.5" /> {t('dashboard.copy')}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 border-t border-gray-100 pt-3 text-xs text-gray-500">
          {tenant.subscription.currentPeriodEnd
            ? t('dashboard.planInfo', { plan: planName, date: formatDate(tenant.subscription.currentPeriodEnd) })
            : t('dashboard.planInfoNoEnd', { plan: planName })}
          {' · '}<Link to="/owner/billing" className="font-semibold text-brand hover:underline">{t('nav.billing')}</Link>
          {' · '}{t('dashboard.properties.usage', { used: properties.limits.properties.used, max: properties.limits.properties.max ?? '∞' })}
        </p>
      </Panel>
    </div>
  );
}
