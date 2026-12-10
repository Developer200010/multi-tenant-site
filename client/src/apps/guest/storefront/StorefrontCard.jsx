import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MapPin, Star, BadgeCheck, Store, ImageOff } from 'lucide-react';
import { formatMoney } from '../../../utils/format';
import { accentVars, initialsOf } from './theme';

export function StorefrontAvatar({ sf, className = 'h-14 w-14 text-lg', ring = 'ring-4 ring-white' }) {
  if (sf.logo) return <img src={sf.logo} alt="" className={`shrink-0 rounded-full bg-white object-cover ${ring} ${className}`} />;
  return (
    <span style={accentVars(sf.accentColor)} className={`flex shrink-0 items-center justify-center rounded-full bg-brand font-display font-semibold text-white ${ring} ${className}`}>
      {initialsOf(sf.name)}
    </span>
  );
}

// "Channel" card: banner (first carousel image), round logo overlapping it, name, location and quick stats.
export default function StorefrontCard({ sf }) {
  const { t } = useTranslation();
  return (
    <Link to={`/s/${sf.slug}`} className="group flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-gray-100 transition duration-300 hover:-translate-y-1 hover:shadow-float">
      <div className="relative aspect-[16/9] overflow-hidden bg-gray-100">
        {sf.cover
          ? <img src={sf.cover} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
          : <span className="flex h-full items-center justify-center text-gray-300"><ImageOff className="h-8 w-8" /></span>}
        <div className="absolute inset-0 bg-linear-to-t from-black/45 via-transparent to-transparent" />
        {sf.featured && (
          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-brand-accent shadow-sm">{t('sf.card.featured')}</span>
        )}
        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/40 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
          <Store className="h-3.5 w-3.5" /> {t('sf.card.stays', { count: sf.properties })}
        </span>
      </div>
      <div className="relative flex min-h-[154px] flex-1 flex-col px-5 pb-5">
        <div className="-mt-8 flex items-end justify-between gap-3">
          <StorefrontAvatar sf={sf} className="h-16 w-16 text-xl" />
          {sf.rating > 0 && (
            <span className="mb-1 inline-flex items-center gap-1 text-sm font-semibold"><Star className="h-4 w-4 fill-sun text-sun" /> {sf.rating.toFixed(2)}</span>
          )}
        </div>
        <h3 className="mt-3 flex items-center gap-1.5 text-lg font-semibold leading-tight group-hover:text-brand">
          <span className="truncate">{sf.name}</span>
          <BadgeCheck className="h-4 w-4 shrink-0 text-brand" aria-label={t('sf.verified')} />
        </h3>
        <p className="mt-0.5 truncate text-xs text-gray-500">@{sf.slug}</p>
        <p className="mt-2 min-h-5 truncate text-sm text-gray-600">{sf.tagline || '\u00a0'}</p>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-gray-100 pt-3 text-sm">
          <span className="flex min-w-0 items-center gap-1 text-gray-500"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{[sf.city, sf.region].filter(Boolean).join(', ') || '—'}</span></span>
          {sf.priceFrom > 0 && <span className="shrink-0 text-gray-600">{t('sf.card.from')} <b className="text-ink">{formatMoney(sf.priceFrom)}</b></span>}
        </div>
      </div>
    </Link>
  );
}

export function StorefrontCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-gray-100">
      <div className="aspect-[16/9] animate-pulse bg-gray-100" />
      <div className="space-y-2 p-5"><div className="h-4 w-1/2 animate-pulse rounded bg-gray-100" /><div className="h-3 w-1/3 animate-pulse rounded bg-gray-100" /></div>
    </div>
  );
}
