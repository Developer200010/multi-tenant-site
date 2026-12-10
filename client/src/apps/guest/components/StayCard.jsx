import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Heart, Star, BadgeCheck, ImageOff } from 'lucide-react';
import { formatMoney } from '../../../utils/format';

// Normalised card shape: { slug, name, city, region, cover, rating, priceFrom, compareAtFrom, typeLabel, tags[], topHost, href }
export default function StayCard({ stay }) {
  const { t } = useTranslation();
  const [saved, setSaved] = useState(false);
  const savePct = stay.compareAtFrom > stay.priceFrom && stay.priceFrom ? Math.round((1 - stay.priceFrom / stay.compareAtFrom) * 100) : 0;

  return (
    <Link to={stay.href || `/p/${stay.slug}`}
      className="group flex h-full flex-col rounded-2xl border border-gray-100 bg-white p-2 shadow-card transition duration-300 hover:-translate-y-0.5 hover:shadow-float">
      <div className="relative aspect-[4/3.6] overflow-hidden rounded-xl bg-gray-100">
        {stay.cover
          ? <img src={stay.cover} alt={stay.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          : <span className="flex h-full items-center justify-center text-gray-300"><ImageOff className="h-8 w-8" /></span>}
        {savePct > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-brand shadow-sm">{t('stay.saveVsOta', { pct: savePct })}</span>
        )}
        <button type="button" onClick={(e) => { e.preventDefault(); setSaved((s) => !s); }} className="absolute right-3 top-3 rounded-full p-1.5 transition hover:scale-110"
          aria-label={t('stay.save')} aria-pressed={saved}>
          <Heart className={`h-6 w-6 drop-shadow ${saved ? 'fill-brand-accent text-brand-accent' : 'fill-black/30 text-white'}`} strokeWidth={2} />
        </button>
      </div>
      <div className="space-y-0.5 px-2 pb-2 pt-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate font-semibold">{stay.name}</h3>
          {stay.rating > 0
            ? <span className="flex shrink-0 items-center gap-1 text-sm"><Star className="h-3.5 w-3.5 fill-current" /> {stay.rating.toFixed(2)}</span>
            : <span className="shrink-0 rounded-md bg-brand-light px-1.5 py-0.5 text-[11px] font-bold text-brand">{t('stay.new')}</span>}
        </div>
        <p className="flex items-center gap-1 text-sm text-gray-500">
          {[stay.city, stay.region].filter(Boolean).join(', ')}
          {stay.topHost && <BadgeCheck className="h-4 w-4 text-brand" aria-label={t('stay.topHost')} />}
        </p>
        <p className="truncate text-sm text-gray-500">{[stay.typeLabel, ...(stay.tags || [])].filter(Boolean).join(' · ')}</p>
        {stay.priceFrom > 0 && (
          <p className="pt-1 text-sm">
            {savePct > 0 && <span className="mr-1.5 text-gray-400 line-through">{formatMoney(stay.compareAtFrom)}</span>}
            <span className="font-bold">{formatMoney(stay.priceFrom)}</span>
            <span className="text-gray-600"> {t('stay.perNight')}</span>
          </p>
        )}
      </div>
    </Link>
  );
}

