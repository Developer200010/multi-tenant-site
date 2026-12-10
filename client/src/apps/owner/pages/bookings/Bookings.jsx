import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FilterTabs, SearchInput, Select, useToast } from '../../../../components/ui';
import BookingsTable, { SCOPES } from '../../../../components/booking/BookingsTable';
import { ownerBookingsApi } from '../../../../services/catalog';
import { getErrorMessage } from '../../../../services/api';

export default function OwnerBookings() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const scope = params.get('scope') || 'upcoming';
  const q = params.get('q') || '';
  const paymentStatus = params.get('payment') || 'all';
  const page = Number(params.get('page')) || 1;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v && v !== 'all' ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    if (patch.scope === 'all') next.set('scope', 'all');
    setParams(next, { replace: true });
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await ownerBookingsApi.list({ scope, q, page, paymentStatus, limit: 20, sort: scope === 'upcoming' ? 'checkIn' : '-createdAt' }));
    } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setLoading(false); }
  }, [scope, q, page, paymentStatus, toast]);
  useEffect(() => { load(); }, [load]);

  const counts = data?.counts || {};
  const tabs = SCOPES.map((s) => ({ value: s, label: t(`hostBookings.scope.${s}`), count: s === 'pending' ? counts.pending || 0 : undefined }));

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-semibold">{t('nav.bookings')}</h1>
        <p className="mt-1 text-sm text-gray-500">{t('hostBookings.subtitle')}</p>
      </div>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs tabs={tabs} value={scope} onChange={(v) => update({ scope: v })} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select className="sm:w-48" value={paymentStatus} onChange={(e) => update({ payment: e.target.value })}
            options={['all', 'unpaid', 'pending', 'paid', 'partially_refunded', 'refunded'].map((s) => ({ value: s, label: s === 'all' ? t('hostBookings.allPayments') : t(`bookingPayment.${s}`) }))} />
          <SearchInput className="w-full sm:w-72" value={q} onChange={(v) => update({ q: v })} placeholder={t('hostBookings.search')} />
        </div>
      </div>
      <BookingsTable data={data} loading={loading} onOpen={(b) => navigate(`/owner/bookings/${b.id}`)} onPage={(pg) => update({ page: String(pg) })}
        emptyText={t(`hostBookings.emptyScope.${scope}`)} />
    </div>
  );
}
