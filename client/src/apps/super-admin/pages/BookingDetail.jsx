import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ShieldAlert, Trash2, Undo2 } from 'lucide-react';
import { Button, ConfirmDialog, Input, PageLoader, Select, useToast } from '../../../components/ui';
import BookingManager from '../../../components/booking/BookingManager';
import { adminBookingsApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { formatMoney } from '../../../utils/format';

const api = { update: adminBookingsApi.update, action: adminBookingsApi.action, rooms: adminBookingsApi.rooms };
const STATUSES = ['pending', 'confirmed', 'rejected', 'cancelled', 'completed', 'no_show', 'expired'];
const PAYMENTS = ['unpaid', 'paid', 'partially_refunded', 'refunded', 'failed'];

// Super Admin overrides: direct status changes, refunds, deletion.
function AdminPanel({ booking, onChange }) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const [status, setStatus] = useState(booking.status);
  const [payment, setPayment] = useState(booking.paymentStatus);
  const [refund, setRefund] = useState('');
  const [busy, setBusy] = useState('');
  const [deleting, setDeleting] = useState(false);
  useEffect(() => { setStatus(booking.status); setPayment(booking.paymentStatus); }, [booking.status, booking.paymentStatus]);
  const net = booking.payment.amountPaid - booking.payment.amountRefunded;
  const stripePaid = booking.payment.method === 'online' && !!booking.stripe?.paymentIntentId;

  const run = async (key, fn, msg) => {
    setBusy(key);
    try { const res = await fn(); if (res?.booking) onChange(res.booking); toast(msg, 'success'); return true; } catch (err) { toast(getErrorMessage(err), 'error'); return false; } finally { setBusy(''); }
  };

  return (
    <section className="rounded-2xl border border-violet-200 bg-white p-5 shadow-card">
      <h2 className="mb-4 flex items-center gap-2 font-semibold"><ShieldAlert className="h-4 w-4 text-violet-600" />{t('bookingsAdmin.overrides')}</h2>
      <div className="space-y-3">
        <Select label={t('bk.status')} value={status} onChange={(e) => setStatus(e.target.value)} options={STATUSES.map((s) => ({ value: s, label: t(`bookingStatus.${s}`) }))} />
        <Select label={t('bk.payment')} value={payment} onChange={(e) => setPayment(e.target.value)} disabled={stripePaid}
          hint={stripePaid ? t('bookingsAdmin.stripeManaged') : undefined} options={PAYMENTS.map((s) => ({ value: s, label: t(`bookingPayment.${s}`) }))} />
        <Button size="sm" className="w-full" loading={busy === 'status'} disabled={status === booking.status && payment === booking.paymentStatus}
          onClick={() => run('status', () => adminBookingsApi.setStatus(booking.id, {
            ...(status !== booking.status && { status }), ...(payment !== booking.paymentStatus && { paymentStatus: payment }),
          }), t('bookingsAdmin.statusToast'))}>{t('bookingsAdmin.applyStatus')}</Button>
      </div>
      {net > 0 && (
        <div className="mt-5 space-y-2 border-t border-gray-100 pt-4">
          <Input type="number" step="0.01" min="0" label={t('bookingsAdmin.refund')} value={refund} onChange={(e) => setRefund(e.target.value)}
            placeholder={(net / 100).toFixed(2)} hint={t('hostBookings.refundMax', { amount: formatMoney(net, booking.pricing.currency, { decimals: 2 }) })} />
          <Button size="sm" variant="secondary" className="w-full" loading={busy === 'refund'}
            onClick={() => run('refund', () => adminBookingsApi.refund(booking.id, refund ? { amount: Math.round(Number(refund) * 100) } : {}), t('bookingsAdmin.refundToast')).then(() => setRefund(''))}>
            <Undo2 className="h-4 w-4" /> {t('bookingsAdmin.issueRefund')}
          </Button>
        </div>
      )}
      <Button size="sm" variant="ghost" className="mt-5 w-full text-red-600 hover:bg-red-50" onClick={() => setDeleting(true)}><Trash2 className="h-4 w-4" /> {t('bookingsAdmin.delete')}</Button>
      <ConfirmDialog open={deleting} onClose={() => setDeleting(false)} loading={busy === 'delete'} confirmText={booking.reference} confirmLabel={t('common.delete')}
        title={t('bookingsAdmin.deleteTitle')} message={t('bookingsAdmin.deleteText')}
        onConfirm={async () => {
          setBusy('delete');
          try { await adminBookingsApi.remove(booking.id); toast(t('bookingsAdmin.deletedToast'), 'success'); navigate('/super-admin/bookings'); } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setBusy(''); setDeleting(false); }
        }} />
    </section>
  );
}

export default function AdminBookingDetail() {
  const { id } = useParams();
  const { t } = useTranslation();
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { adminBookingsApi.get(id).then((d) => setBooking(d.booking)).catch((err) => setError(getErrorMessage(err))); }, [id]);

  return (
    <div className="mx-auto max-w-6xl animate-fade-up">
      <Link to="/super-admin/bookings" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-ink"><ArrowLeft className="h-4 w-4" /> {t('hostBookings.back')}</Link>
      {error ? <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p> : !booking ? <PageLoader /> : (
        <>
          <div className="mb-6">
            <h1 className="font-display text-3xl font-semibold">{booking.guest.firstName} {booking.guest.lastName}</h1>
            {booking.tenant?.id && <Link to={`/super-admin/owners/${booking.tenant.id}`} className="text-sm font-semibold text-brand hover:underline">{booking.tenant.name}</Link>}
          </div>
          <BookingManager booking={booking} api={api} onChange={setBooking} role="superadmin" sidebarExtra={<AdminPanel booking={booking} onChange={setBooking} />} />
        </>
      )}
    </div>
  );
}
