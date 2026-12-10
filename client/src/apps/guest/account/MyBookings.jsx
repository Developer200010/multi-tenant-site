import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Luggage, ChevronRight, CreditCard, Search } from 'lucide-react';
import { FilterTabs, Loader, EmptyState, useToast } from '../../../components/ui';
import { BookingStatusBadge, PaymentStatusBadge } from '../../../components/booking/BookingBadges';
import { PropertyThumb, DateRange } from '../../../components/booking/StaySummary';
import { accountApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { formatMoney } from '../../../utils/format';

const SCOPES = ['upcoming', 'past', 'cancelled', 'all'];

function TripCard({ b }) {
  const { t } = useTranslation();
  return (
    <Link to={`/account/bookings/${b.reference}`} className="group flex flex-col gap-4 rounded-3xl border border-gray-200 bg-white p-4 transition hover:shadow-float sm:flex-row sm:items-center">
      <PropertyThumb property={b.property} className="h-32 w-full sm:h-24 sm:w-32" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2"><BookingStatusBadge status={b.status} /><PaymentStatusBadge status={b.paymentStatus} method={b.payment.method} /></div>
        <p className="mt-2 truncate text-lg font-semibold">{b.property.name}</p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-600">
          <DateRange booking={b} /><span>· {b.room.name}</span><span>· {t('bk.guestsCount', { count: b.guests.adults + b.guests.children })}</span>
        </p>
        <p className="mt-1 font-mono text-xs text-gray-400">{b.reference}</p>
      </div>
      <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
        <p className="text-lg font-bold">{formatMoney(b.pricing.total, b.pricing.currency, { decimals: 2 })}</p>
        {b.permissions.pay
          ? <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-accent px-3 py-1.5 text-xs font-semibold text-white"><CreditCard className="h-3.5 w-3.5" />{t('account.completePayment')}</span>
          : <ChevronRight className="h-5 w-5 text-gray-400 transition group-hover:translate-x-0.5" />}
      </div>
    </Link>
  );
}

export default function MyBookings() {
  const { t } = useTranslation();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const scope = params.get('scope') || 'upcoming';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    accountApi.bookings({ scope }).then(setData).catch((err) => toast(getErrorMessage(err), 'error')).finally(() => setLoading(false));
  }, [scope, toast]);

  const tabs = SCOPES.map((s) => ({ value: s, label: t(`account.scope.${s}`), count: s === 'upcoming' ? data?.counts.upcoming : s === 'all' ? data?.counts.all : undefined }));

  return (
    <div className="animate-fade-up">
      <div className="mb-5"><FilterTabs tabs={tabs} value={scope} onChange={(v) => setParams(v === 'upcoming' ? {} : { scope: v }, { replace: true })} /></div>
      {loading && !data ? <div className="py-16 text-center text-brand"><Loader /></div>
        : data.items.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-gray-300">
            <EmptyState icon={Luggage} title={t(`account.empty.${scope}`)} text={t('account.emptyText')}
              action={<Link to="/search" className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white"><Search className="h-4 w-4" />{t('account.findStay')}</Link>} />
          </div>
        ) : (
          <div className={`space-y-4 ${loading ? 'opacity-60' : ''}`}>{data.items.map((b) => <TripCard key={b.id} b={b} />)}</div>
        )}
    </div>
  );
}
