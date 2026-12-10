import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, CalendarCheck, Hourglass, Euro } from 'lucide-react';
import { Button, FilterTabs, SearchInput, Select, useToast } from '../../../components/ui';
import BookingsTable, { SCOPES } from '../../../components/booking/BookingsTable';
import { adminBookingsApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { PageHeader, StatCard } from '../components/AdminUI';
import AdminBookingForm from '../components/AdminBookingForm';

export default function AdminBookings() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const scope = params.get('scope') || 'all';
  const q = params.get('q') || '';
  const paymentStatus = params.get('payment') || 'all';
  const page = Number(params.get('page')) || 1;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v && v !== 'all' ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };
  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await adminBookingsApi.list({ scope, q, page, paymentStatus, limit: 20 })); } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setLoading(false); }
  }, [scope, q, page, paymentStatus, toast]);
  useEffect(() => { load(); }, [load]);

  const counts = data?.counts || {};
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <PageHeader title={t('nav.bookings')} subtitle={t('bookingsAdmin.subtitle')}
        actions={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> {t('bookingsAdmin.new')}</Button>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard icon={CalendarCheck} label={t('bookingsAdmin.total')} value={total} />
        <StatCard icon={Hourglass} tone="amber" label={t('bookingStatus.pending')} value={counts.pending || 0} onClick={() => update({ scope: 'pending' })} />
        <StatCard icon={Euro} tone="green" label={t('bookingStatus.confirmed')} value={counts.confirmed || 0} />
      </div>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs tabs={SCOPES.map((s) => ({ value: s, label: t(`hostBookings.scope.${s}`) }))} value={scope} onChange={(v) => update({ scope: v })} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select className="sm:w-48" value={paymentStatus} onChange={(e) => update({ payment: e.target.value })}
            options={['all', 'unpaid', 'pending', 'paid', 'partially_refunded', 'refunded', 'failed'].map((s) => ({ value: s, label: s === 'all' ? t('hostBookings.allPayments') : t(`bookingPayment.${s}`) }))} />
          <SearchInput className="w-full sm:w-72" value={q} onChange={(v) => update({ q: v })} placeholder={t('hostBookings.search')} />
        </div>
      </div>
      <BookingsTable data={data} loading={loading} showOwner onOpen={(b) => navigate(`/super-admin/bookings/${b.id}`)} onPage={(pg) => update({ page: String(pg) })} />
      <AdminBookingForm open={creating} onClose={() => setCreating(false)}
        onCreated={(b) => { toast(t('bookingsAdmin.createdToast', { ref: b.reference }), 'success'); navigate(`/super-admin/bookings/${b.id}`); }} />
    </div>
  );
}
