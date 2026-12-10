import { useTranslation } from 'react-i18next';
import { CalendarDays, Users, BedDouble, Moon, Building2 } from 'lucide-react';
import { formatDay } from '../../utils/format';

// Check-in / check-out tiles with times, used by checkout, confirmation and booking detail pages.
export function StayDates({ booking, property }) {
  const { t } = useTranslation();
  const p = property || booking.property || {};
  return (
    <div className="grid grid-cols-2 divide-x divide-gray-200 overflow-hidden rounded-2xl border border-gray-200">
      <div className="p-4">
        <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">{t('bk.checkIn')}</p>
        <p className="mt-1 font-semibold">{formatDay(booking.checkIn)}</p>
        <p className="text-xs text-gray-500">{t('bk.fromTime', { from: p.checkInFrom || p.checkIn?.from || '15:00', until: p.checkInUntil || p.checkIn?.until || '20:00' })}</p>
      </div>
      <div className="p-4">
        <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">{t('bk.checkOut')}</p>
        <p className="mt-1 font-semibold">{formatDay(booking.checkOut)}</p>
        <p className="text-xs text-gray-500">{t('bk.untilTime', { time: p.checkOutUntil || p.checkOut?.until || '11:00' })}</p>
      </div>
    </div>
  );
}

export function StayFacts({ booking }) {
  const { t } = useTranslation();
  const guests = (booking.guests?.adults || 0) + (booking.guests?.children || 0);
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-600">
      <li className="flex items-center gap-1.5"><Moon className="h-4 w-4" /> {t('bk.nights', { count: booking.nights })}</li>
      <li className="flex items-center gap-1.5"><Users className="h-4 w-4" /> {t('bk.guestsBreakdown', { adults: booking.guests?.adults || 0, children: booking.guests?.children || 0, count: guests })}</li>
      {booking.room?.name && <li className="flex items-center gap-1.5"><BedDouble className="h-4 w-4" /> {booking.room.name}</li>}
    </ul>
  );
}

export function PropertyThumb({ property, className = 'h-16 w-20' }) {
  return property?.cover
    ? <img src={property.cover} alt="" className={`${className} shrink-0 rounded-xl object-cover`} />
    : <span className={`${className} flex shrink-0 items-center justify-center rounded-xl bg-gray-100 text-gray-400`}><Building2 className="h-5 w-5" /></span>;
}

export function DateRange({ booking }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <CalendarDays className="h-3.5 w-3.5 text-gray-400" />
      {formatDay(booking.checkIn, { day: 'numeric', month: 'short' })} → {formatDay(booking.checkOut, { day: 'numeric', month: 'short', year: 'numeric' })}
    </span>
  );
}
