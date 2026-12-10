import { useTranslation } from 'react-i18next';
import { CalendarX2 } from 'lucide-react';
import { Loader, EmptyState, Pagination } from '../ui';
import { BookingStatusBadge, PaymentStatusBadge } from './BookingBadges';
import { DateRange } from './StaySummary';
import { formatMoney, formatDate } from '../../utils/format';

// Bookings table for the owner panel and the Super Admin (showOwner adds the B&B owner column).
export default function BookingsTable({ data, loading, onOpen, onPage, showOwner = false, emptyText }) {
  const { t } = useTranslation();
  const cols = showOwner ? 8 : 7;
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-card">
      <div className="relative overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="border-b border-gray-100 bg-gray-50/60 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-5 py-3">{t('bk.reference')}</th>
              <th className="px-5 py-3">{t('bk.leadGuest')}</th>
              <th className="px-5 py-3">{t('bk.stay')}</th>
              {showOwner && <th className="px-5 py-3">{t('admin.owners.cols.owner')}</th>}
              <th className="px-5 py-3">{t('bk.dates')}</th>
              <th className="px-5 py-3">{t('bk.status')}</th>
              <th className="px-5 py-3">{t('bk.payment')}</th>
              <th className="px-5 py-3 text-right">{t('bk.total')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && !data ? <tr><td colSpan={cols} className="py-16 text-center text-brand"><Loader /></td></tr>
              : data?.items.length === 0 ? <tr><td colSpan={cols}><EmptyState icon={CalendarX2} title={emptyText || t('hostBookings.empty')} /></td></tr>
              : data.items.map((b) => (
                <tr key={b.id} onClick={() => onOpen(b)} className={`cursor-pointer hover:bg-gray-50 ${loading ? 'opacity-60' : ''}`}>
                  <td className="whitespace-nowrap px-5 py-3"><p className="font-mono text-xs font-semibold">{b.reference}</p><p className="text-[11px] text-gray-500">{formatDate(b.createdAt)}</p></td>
                  <td className="px-5 py-3"><p className="font-semibold">{b.guest.firstName} {b.guest.lastName}</p><p className="text-xs text-gray-500">{b.guest.email}</p></td>
                  <td className="px-5 py-3"><p className="font-medium">{b.property.name}</p><p className="text-xs text-gray-500">{b.room.name} · {t('bk.guestsCount', { count: b.guests.adults + b.guests.children })}</p></td>
                  {showOwner && <td className="px-5 py-3 text-gray-700">{b.tenant?.name || '—'}</td>}
                  <td className="px-5 py-3 text-gray-700"><DateRange booking={b} /><p className="text-xs text-gray-500">{t('bk.nights', { count: b.nights })}</p></td>
                  <td className="px-5 py-3"><BookingStatusBadge status={b.status} /></td>
                  <td className="px-5 py-3"><PaymentStatusBadge status={b.paymentStatus} method={b.payment.method} /></td>
                  <td className="whitespace-nowrap px-5 py-3 text-right font-semibold">{formatMoney(b.pricing.total, b.pricing.currency, { decimals: 2 })}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {data && <div className="border-t border-gray-100 px-4"><Pagination page={data.page} pages={data.pages} total={data.total} onChange={onPage} /></div>}
    </div>
  );
}

export const SCOPES = ['upcoming', 'pending', 'past', 'cancelled', 'all'];
