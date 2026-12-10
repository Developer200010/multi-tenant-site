import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CreditCard, Pencil, Ban, Mail, Phone, MapPin, ShieldCheck, MessageSquareText, Clock, Copy } from 'lucide-react';
import { Button, ConfirmDialog, Textarea, useToast } from '../../../components/ui';
import { BookingStatusBadge, PaymentStatusBadge } from '../../../components/booking/BookingBadges';
import { StayDates, StayFacts, PropertyThumb } from '../../../components/booking/StaySummary';
import { EditBookingModal } from '../../../components/booking/BookingManager';
import { accountApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { formatDate, formatMoney } from '../../../utils/format';

function Card({ title, children, className = '' }) {
  return (
    <section className={`rounded-3xl border border-gray-200 bg-white p-5 sm:p-6 ${className}`}>
      {title && <h2 className="mb-4 font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

// A visitor's booking: details, payment, policy and the actions they're allowed to take.
export default function GuestBookingView({ booking, onChange }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const b = booking;
  const money = (v) => formatMoney(v, b.pricing.currency, { decimals: 2 });
  const refund = b.refundIfCancelled;

  const cancel = async () => {
    setBusy(true);
    try {
      const res = await accountApi.cancel(b.reference, reason || undefined);
      onChange(res.booking);
      setCancelOpen(false);
      if (res.refundError) toast(res.refundError, 'error');
      else toast(res.refund ? t('account.cancelledRefund', { amount: money(res.refund) }) : t('account.cancelled'), 'success');
    } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setBusy(false); }
  };

  const copyRef = async () => {
    try { await navigator.clipboard.writeText(b.reference); toast(t('dashboard.copied'), 'success'); } catch { /* ignore */ }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-6">
        <Card>
          <div className="flex flex-col gap-4 sm:flex-row">
            <PropertyThumb property={b.property} className="h-28 w-full sm:w-40" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap gap-2"><BookingStatusBadge status={b.status} /><PaymentStatusBadge status={b.paymentStatus} method={b.payment.method} /></div>
              <h2 className="mt-2 text-xl font-semibold">{b.property.slug ? <Link to={`/p/${b.property.slug}`} className="hover:underline">{b.property.name}</Link> : b.property.name}</h2>
              {b.property.address && <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-500"><MapPin className="h-4 w-4" />{b.property.address}</p>}
              <div className="mt-3"><StayFacts booking={b} /></div>
            </div>
          </div>
          <div className="mt-5"><StayDates booking={b} /></div>
        </Card>

        <Card title={t('bk.guestDetails')}>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="text-gray-500">{t('bk.leadGuest')}</dt><dd className="font-semibold">{b.guest.firstName} {b.guest.lastName}</dd></div>
            <div><dt className="text-gray-500">{t('auth.email')}</dt><dd className="font-medium">{b.guest.email}</dd></div>
            <div><dt className="text-gray-500">{t('bk.phone')}</dt><dd className="font-medium">{b.guest.phone || '—'}</dd></div>
            <div><dt className="text-gray-500">{t('bk.arrivalTime')}</dt><dd className="inline-flex items-center gap-1.5 font-medium"><Clock className="h-3.5 w-3.5 text-gray-400" />{b.guest.arrivalTime || t('book.arrivalUnknown')}</dd></div>
          </dl>
          {b.guest.specialRequests && (
            <div className="mt-4 rounded-2xl bg-sand p-3 text-sm"><p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-gray-500"><MessageSquareText className="h-3.5 w-3.5" />{t('bk.specialRequests')}</p><p className="whitespace-pre-line">{b.guest.specialRequests}</p></div>
          )}
        </Card>

        <Card title={t('bk.cancellationPolicy')}>
          <p className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-brand" />{t(`cancellation.${b.property.cancellationPolicy || 'moderate'}.name`)}</p>
          <p className="mt-1 text-sm text-gray-600">{t(`cancellation.${b.property.cancellationPolicy || 'moderate'}.text`)}</p>
          {refund?.deadline && b.payment.amountPaid > 0 && (
            <p className="mt-3 rounded-xl bg-sand px-3 py-2 text-xs text-gray-600">{t('account.refundDeadline', { date: formatDate(refund.deadline, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }), percent: refund.percent || (b.property.cancellationPolicy === 'strict' ? 50 : 100) })}</p>
          )}
          {b.cancellation && (
            <div className="mt-4 rounded-2xl border border-gray-200 p-3 text-sm">
              <p className="font-medium">{t('bk.cancelledBy', { who: t(`roles.${b.cancellation.role || 'system'}`), date: formatDate(b.cancellation.at) })}</p>
              {b.cancellation.reason && <p className="mt-1 text-gray-600">{b.cancellation.reason}</p>}
              {b.cancellation.refundAmount > 0 && <p className="mt-1 text-gray-600">{t('bk.refundedAmount', { amount: money(b.cancellation.refundAmount) })}</p>}
            </div>
          )}
        </Card>

        {(b.property.contactEmail || b.property.contactPhone) && (
          <Card title={t('account.contactHost')}>
            <div className="flex flex-wrap gap-3">
              {b.property.contactPhone && <a href={`tel:${b.property.contactPhone}`} className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm hover:border-ink"><Phone className="h-4 w-4" />{b.property.contactPhone}</a>}
              {b.property.contactEmail && <a href={`mailto:${b.property.contactEmail}?subject=${encodeURIComponent(`${t('bk.reference')} ${b.reference}`)}`} className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm hover:border-ink"><Mail className="h-4 w-4" />{b.property.contactEmail}</a>}
            </div>
          </Card>
        )}
      </div>

      <aside className="space-y-6 lg:sticky lg:top-24 lg:h-fit">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{t('bk.reference')}</p>
          <button type="button" onClick={copyRef} className="mt-1 inline-flex items-center gap-2 font-mono text-lg font-bold hover:text-brand" title={t('dashboard.copy')}>{b.reference} <Copy className="h-4 w-4 text-gray-400" /></button>
          <p className="mt-1 text-xs text-gray-500">{t('bk.bookedOn', { date: formatDate(b.createdAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) })}</p>

          <dl className="mt-5 space-y-2 border-t border-gray-100 pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-gray-600">{money(b.pricing.nightlyRate)} × {t('bk.nights', { count: b.nights })}</dt><dd>{money(b.pricing.subtotal)}</dd></div>
            {b.pricing.total !== b.pricing.subtotal && <div className="flex justify-between text-gray-600"><dt>{t('hostBookings.adjusted')}</dt><dd>{money(b.pricing.total - b.pricing.subtotal)}</dd></div>}
            <div className="flex justify-between border-t border-gray-100 pt-2 text-base font-bold"><dt>{t('bk.total')}</dt><dd>{money(b.pricing.total)}</dd></div>
            {b.payment.amountPaid > 0 && <div className="flex justify-between"><dt className="text-gray-600">{t('bk.paid')}</dt><dd>{money(b.payment.amountPaid)}</dd></div>}
            {b.payment.amountRefunded > 0 && <div className="flex justify-between"><dt className="text-gray-600">{t('bk.refunded')}</dt><dd>−{money(b.payment.amountRefunded)}</dd></div>}
            {b.payment.balanceDue > 0 && ['pending', 'confirmed'].includes(b.status) && (
              <div className="flex justify-between font-semibold"><dt>{t(b.payment.method === 'property' ? 'bk.dueAtProperty' : 'bk.balanceDue')}</dt><dd>{money(b.payment.balanceDue)}</dd></div>
            )}
          </dl>
          <p className="mt-3 text-xs text-gray-500">{t(`paymentMethod.${b.payment.method}`)}</p>

          <div className="mt-5 space-y-2">
            {b.permissions.pay && (
              <Button as="a" href={b.checkoutUrl} variant="accent" className="w-full"><CreditCard className="h-4 w-4" /> {t('account.payNow', { amount: money(b.pricing.total) })}</Button>
            )}
            {b.permissions.pay && b.holdExpiresAt && <p className="text-center text-xs text-gray-500">{t('account.holdUntil', { time: formatDate(b.holdExpiresAt, { hour: '2-digit', minute: '2-digit' }) })}</p>}
            {b.permissions.editDetails && <Button variant="secondary" className="w-full" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> {t(b.permissions.changeDates ? 'account.modify' : 'account.editDetails')}</Button>}
            {b.permissions.cancel && <Button variant="ghost" className="w-full text-red-600 hover:bg-red-50" onClick={() => setCancelOpen(true)}><Ban className="h-4 w-4" /> {t('account.cancel')}</Button>}
          </div>
        </Card>
      </aside>

      <EditBookingModal open={editing} onClose={() => setEditing(false)} booking={b} guestMode canEditPrice={false}
        onSave={async (body) => { const res = await accountApi.update(b.reference, body); onChange(res.booking); toast(t('account.updated'), 'success'); }} />
      <ConfirmDialog open={cancelOpen} onClose={() => setCancelOpen(false)} onConfirm={cancel} loading={busy}
        title={t('account.cancelTitle')} confirmLabel={t('account.cancelConfirm')}
        message={(
          <span className="block space-y-3">
            <span className="block">{refund?.amount > 0 ? t('account.cancelRefund', { amount: money(refund.amount) }) : b.payment.amountPaid > 0 ? t('account.cancelNoRefund') : t('account.cancelFree')}</span>
            <Textarea rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('account.cancelReasonPh')} />
          </span>
        )} />
    </div>
  );
}
