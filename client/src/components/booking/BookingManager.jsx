import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Check, X, Ban, CircleCheckBig, UserX, Wallet, Pencil, Mail, Phone, Clock, MessageSquareText, StickyNote, History, ExternalLink, UserRound,
} from 'lucide-react';
import { Button, Modal, Input, Select, Textarea, useToast } from '../ui';
import { BookingStatusBadge, PaymentStatusBadge } from './BookingBadges';
import { StayDates, StayFacts, PropertyThumb } from './StaySummary';
import { getErrorMessage, getFieldErrors } from '../../services/api';
import { formatDate, formatMoney, nightsBetween } from '../../utils/format';

function Section({ title, icon: Icon, action, children }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-card">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold">{Icon && <Icon className="h-4 w-4 text-gray-400" />}{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const money = (v, b) => formatMoney(v, b.pricing.currency, { decimals: 2 });

// Edit dates, room, guests, details and (owner/admin) the price.
export function EditBookingModal({ open, onClose, booking, loadRooms, onSave, canEditPrice = true, guestMode = false }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm({
      checkIn: booking.checkIn, checkOut: booking.checkOut, roomId: booking.room.id, adults: booking.guests.adults, children: booking.guests.children,
      guest: { ...booking.guest, arrivalTime: booking.guest.arrivalTime || '', phone: booking.guest.phone || '', specialRequests: booking.guest.specialRequests || '' },
      total: (booking.pricing.total / 100).toFixed(2), overridePrice: false,
    });
    if (loadRooms) loadRooms(booking.property.id).then((r) => setRooms(r.rooms)).catch(() => setRooms([]));
  }, [open, booking, loadRooms]);

  if (!open || !form) return null;
  const setG = (k) => (e) => setForm((f) => ({ ...f, guest: { ...f.guest, [k]: e.target.value } }));
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const nights = nightsBetween(form.checkIn, form.checkOut);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    const body = {
      adults: Number(form.adults), children: Number(form.children),
      guest: guestMode
        ? { firstName: form.guest.firstName, lastName: form.guest.lastName, phone: form.guest.phone, arrivalTime: form.guest.arrivalTime, specialRequests: form.guest.specialRequests }
        : { firstName: form.guest.firstName, lastName: form.guest.lastName, email: form.guest.email, phone: form.guest.phone, arrivalTime: form.guest.arrivalTime, specialRequests: form.guest.specialRequests },
    };
    if (form.checkIn !== booking.checkIn) body.checkIn = form.checkIn;
    if (form.checkOut !== booking.checkOut) body.checkOut = form.checkOut;
    if (!guestMode && String(form.roomId) !== String(booking.room.id)) body.roomId = form.roomId;
    if (canEditPrice && form.overridePrice) body.total = Math.round(Number(form.total) * 100);
    try {
      await onSave(body);
      onClose();
    } catch (err) {
      setErrors({ ...getFieldErrors(err), _: getErrorMessage(err) });
    } finally { setSaving(false); }
  };

  const allowDates = !guestMode || booking.permissions?.changeDates;
  return (
    <Modal open={open} onClose={onClose} size="lg" title={t('hostBookings.editTitle', { ref: booking.reference })}
      footer={<><Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button><Button type="submit" form="edit-booking" loading={saving}>{t('common.save')}</Button></>}>
      <form id="edit-booking" onSubmit={submit} className="max-h-[65vh] space-y-5 overflow-y-auto px-1">
        {errors._ && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errors._}</p>}
        {allowDates && (
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <Input type="date" label={t('bk.checkIn')} value={form.checkIn} onChange={set('checkIn')} error={errors.checkIn} />
            <Input type="date" label={t('bk.checkOut')} value={form.checkOut} min={form.checkIn} onChange={set('checkOut')} error={errors.checkOut} hint={t('bk.nights', { count: nights })} />
          </fieldset>
        )}
        {guestMode && !allowDates && <p className="rounded-xl bg-sand px-4 py-3 text-xs text-gray-600">{t('account.datesLocked')}</p>}
        <fieldset className="grid gap-4 sm:grid-cols-3">
          {!guestMode && rooms.length > 0 && (
            <Select label={t('bk.room')} value={form.roomId} onChange={set('roomId')} error={errors.roomId}
              options={rooms.map((r) => ({ value: r._id, label: `${r.name} (${t('rooms.guestsN', { count: r.maxGuests })})${r.active ? '' : ` — ${t('hostBookings.inactiveRoom')}`}` }))} />
          )}
          <Input type="number" min={1} max={30} label={t('bk.adults')} value={form.adults} onChange={set('adults')} error={errors.adults} />
          <Input type="number" min={0} max={30} label={t('bk.children')} value={form.children} onChange={set('children')} error={errors.children} />
        </fieldset>
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <Input label={t('auth.firstName')} value={form.guest.firstName} onChange={setG('firstName')} error={errors['guest.firstName']} />
          <Input label={t('auth.lastName')} value={form.guest.lastName} onChange={setG('lastName')} error={errors['guest.lastName']} />
          {!guestMode && <Input type="email" label={t('auth.email')} value={form.guest.email} onChange={setG('email')} error={errors['guest.email']} />}
          <Input label={t('bk.phone')} value={form.guest.phone} onChange={setG('phone')} error={errors['guest.phone']} />
          <Input type="time" label={t('bk.arrivalTime')} value={form.guest.arrivalTime} onChange={setG('arrivalTime')} error={errors['guest.arrivalTime']} />
        </fieldset>
        <Textarea label={t('bk.specialRequests')} rows={3} maxLength={1000} value={form.guest.specialRequests} onChange={setG('specialRequests')} />
        {canEditPrice && (
          <div className="rounded-xl border border-gray-200 p-4">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={form.overridePrice} onChange={(e) => setForm((f) => ({ ...f, overridePrice: e.target.checked }))} className="h-4 w-4 accent-brand" />
              {t('hostBookings.overridePrice')}
            </label>
            {form.overridePrice
              ? <Input className="mt-3" type="number" step="0.01" min="0" label={t('bk.total')} value={form.total} onChange={set('total')} error={errors.total} />
              : <p className="mt-1 text-xs text-gray-500">{t('hostBookings.autoPrice')}</p>}
          </div>
        )}
      </form>
    </Modal>
  );
}

// Reason (and optional refund amount) for reject / cancel
function ReasonModal({ open, onClose, title, text, onSubmit, refundMax, currency, confirmLabel, tone = 'danger' }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [refund, setRefund] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setReason(''); setRefund(refundMax != null ? (refundMax / 100).toFixed(2) : ''); } }, [open, refundMax]);
  const submit = async () => {
    setBusy(true);
    try {
      await onSubmit({ reason: reason || undefined, ...(refundMax != null && { refundAmount: Math.round(Number(refund || 0) * 100) }) });
      onClose();
    } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<><Button variant="secondary" onClick={onClose}>{t('common.back')}</Button><Button variant={tone} onClick={submit} loading={busy}>{confirmLabel}</Button></>}>
      {text && <p className="mb-4 text-sm text-gray-600">{text}</p>}
      <Textarea label={t('hostBookings.reason')} rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('hostBookings.reasonPh')} />
      {refundMax != null && refundMax > 0 && (
        <Input className="mt-4" type="number" step="0.01" min="0" max={(refundMax / 100).toFixed(2)} label={t('hostBookings.refundAmount', { currency: (currency || 'eur').toUpperCase() })}
          hint={t('hostBookings.refundMax', { amount: formatMoney(refundMax, currency, { decimals: 2 }) })} value={refund} onChange={(e) => setRefund(e.target.value)} />
      )}
    </Modal>
  );
}

// api: { update(id, body), action(id, action, body), rooms(propertyId) }
export default function BookingManager({ booking, api, onChange, role = 'owner', sidebarExtra, backTo }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const [editing, setEditing] = useState(false);
  const [reasonFor, setReasonFor] = useState(null); // 'reject' | 'cancel'
  const [note, setNote] = useState(booking.ownerNote || '');
  useEffect(() => setNote(booking.ownerNote || ''), [booking.ownerNote]);
  const b = booking;
  const p = b.permissions || {};
  const isAdmin = role === 'superadmin';
  const net = b.payment.amountPaid - b.payment.amountRefunded;

  const run = async (key, fn, okMsg) => {
    setBusy(key);
    try {
      const res = await fn();
      onChange(res.booking);
      if (res.refundError) toast(res.refundError, 'error');
      else if (okMsg) toast(typeof okMsg === 'function' ? okMsg(res) : okMsg, 'success');
      return res;
    } catch (err) {
      toast(getErrorMessage(err), 'error');
      throw err;
    } finally { setBusy(''); }
  };
  const act = (action, body, msg) => run(action, () => api.action(b.id, action, body), msg);

  const actions = [
    p.confirm && <Button key="c" className="w-full" onClick={() => act('confirm', {}, t('hostBookings.confirmedToast'))} loading={busy === 'confirm'}><Check className="h-4 w-4" /> {t('hostBookings.accept')}</Button>,
    p.reject && <Button key="r" className="w-full" variant="secondary" onClick={() => setReasonFor('reject')}><X className="h-4 w-4" /> {t('hostBookings.reject')}</Button>,
    p.markPaid && <Button key="m" className="w-full" variant="secondary" onClick={() => act('mark-paid', {}, t('hostBookings.paidToast'))} loading={busy === 'mark-paid'}><Wallet className="h-4 w-4" /> {t('hostBookings.markPaid')}</Button>,
    p.complete && <Button key="d" className="w-full" variant="secondary" onClick={() => act('complete', {}, t('hostBookings.completedToast'))} loading={busy === 'complete'}><CircleCheckBig className="h-4 w-4" /> {t('hostBookings.complete')}</Button>,
    p.noShow && <Button key="n" className="w-full" variant="ghost" onClick={() => act('no-show', {}, t('hostBookings.noShowToast'))} loading={busy === 'no-show'}><UserX className="h-4 w-4" /> {t('hostBookings.noShow')}</Button>,
    p.edit && <Button key="e" className="w-full" variant="secondary" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> {t('hostBookings.edit')}</Button>,
    p.cancel && <Button key="x" className="w-full" variant="ghost" onClick={() => setReasonFor('cancel')}><Ban className="h-4 w-4 text-red-600" /> <span className="text-red-600">{t('hostBookings.cancel')}</span></Button>,
  ].filter(Boolean);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-6">
        <Section title={t('bk.stay')}>
          <div className="mb-4 flex items-center gap-4">
            <PropertyThumb property={b.property} />
            <div className="min-w-0">
              <p className="truncate font-semibold">{b.property.name}</p>
              <p className="truncate text-sm text-gray-500">{b.property.address || b.property.city}</p>
              {b.property.slug && <a href={`/p/${b.property.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">{t('hostBookings.viewListing')} <ExternalLink className="h-3 w-3" /></a>}
            </div>
          </div>
          <StayDates booking={b} />
          <div className="mt-4"><StayFacts booking={b} /></div>
        </Section>

        <Section title={t('bk.guestDetails')} icon={UserRound}>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="text-gray-500">{t('bk.leadGuest')}</dt><dd className="font-semibold">{b.guest.firstName} {b.guest.lastName}</dd></div>
            <div><dt className="text-gray-500">{t('auth.email')}</dt><dd><a href={`mailto:${b.guest.email}`} className="inline-flex items-center gap-1.5 font-medium text-brand hover:underline"><Mail className="h-3.5 w-3.5" />{b.guest.email}</a></dd></div>
            <div><dt className="text-gray-500">{t('bk.phone')}</dt><dd>{b.guest.phone ? <a href={`tel:${b.guest.phone}`} className="inline-flex items-center gap-1.5 font-medium hover:underline"><Phone className="h-3.5 w-3.5" />{b.guest.phone}</a> : '—'}</dd></div>
            <div><dt className="text-gray-500">{t('bk.arrivalTime')}</dt><dd className="inline-flex items-center gap-1.5 font-medium"><Clock className="h-3.5 w-3.5 text-gray-400" />{b.guest.arrivalTime || '—'}</dd></div>
          </dl>
          {b.guest.specialRequests && (
            <div className="mt-4 rounded-xl bg-sand p-3 text-sm"><p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-gray-500"><MessageSquareText className="h-3.5 w-3.5" />{t('bk.specialRequests')}</p><p className="whitespace-pre-line">{b.guest.specialRequests}</p></div>
          )}
          {b.guestAccount && (
            <p className="mt-4 text-xs text-gray-500">
              {t('hostBookings.account', { email: b.guestAccount.email, date: formatDate(b.guestAccount.since) })}
              {isAdmin && b.guestUserId && <> · <Link to={`/super-admin/travellers/${b.guestUserId}`} className="font-semibold text-brand hover:underline">{t('hostBookings.openProfile')}</Link></>}
            </p>
          )}
        </Section>

        <Section title={t('bk.payment')} icon={Wallet}>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-gray-600">{money(b.pricing.nightlyRate, b)} × {t('bk.nights', { count: b.nights })}</dt><dd>{money(b.pricing.subtotal, b)}</dd></div>
            {b.pricing.total !== b.pricing.subtotal && <div className="flex justify-between text-gray-600"><dt>{t('hostBookings.adjusted')}</dt><dd>{money(b.pricing.total - b.pricing.subtotal, b)}</dd></div>}
            <div className="flex justify-between border-t border-gray-100 pt-2 text-base font-bold"><dt>{t('bk.total')}</dt><dd>{money(b.pricing.total, b)}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-600">{t('bk.paid')}</dt><dd>{money(b.payment.amountPaid, b)}</dd></div>
            {b.payment.amountRefunded > 0 && <div className="flex justify-between"><dt className="text-gray-600">{t('bk.refunded')}</dt><dd>−{money(b.payment.amountRefunded, b)}</dd></div>}
            {b.payment.balanceDue > 0 && !['cancelled', 'rejected', 'expired'].includes(b.status) && <div className="flex justify-between font-semibold text-brand-accent"><dt>{t('bk.balanceDue')}</dt><dd>{money(b.payment.balanceDue, b)}</dd></div>}
          </dl>
          <p className="mt-4 flex flex-wrap items-center gap-2 text-xs text-gray-500">
            <PaymentStatusBadge status={b.paymentStatus} method={b.payment.method} />
            {t(`paymentMethod.${b.payment.method}`)}{b.payment.paidAt && ` · ${t('bk.paidOn', { date: formatDate(b.payment.paidAt) })}`}
          </p>
          {isAdmin && b.stripe?.paymentIntentId && <p className="mt-2 font-mono text-[11px] text-gray-400">{b.stripe.paymentIntentId}</p>}
          {isAdmin && b.stripe?.failureReason === 'refund_failed' && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{t('hostBookings.refundFailed')}</p>}
        </Section>

        {b.cancellation && (
          <Section title={t('bk.cancellation')} icon={Ban}>
            <p className="text-sm">{t('bk.cancelledBy', { who: t(`roles.${b.cancellation.role || 'system'}`), date: formatDate(b.cancellation.at, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) })}</p>
            {b.cancellation.reason && <p className="mt-2 rounded-xl bg-sand p-3 text-sm">{b.cancellation.reason}</p>}
            {b.cancellation.refundAmount > 0 && <p className="mt-2 text-sm text-gray-600">{t('bk.refundedAmount', { amount: money(b.cancellation.refundAmount, b) })}</p>}
          </Section>
        )}

        <Section title={t('bk.history')} icon={History}>
          <ol className="relative space-y-4 border-l border-gray-200 pl-5">
            {[...(b.history || [])].reverse().map((h, i) => (
              <li key={`${h.at}-${i}`} className="relative">
                <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full bg-brand ring-4 ring-white" />
                <p className="text-sm font-medium">{t(`bk.event.${h.action}`, { defaultValue: h.action })} <span className="font-normal text-gray-500">· {t(`roles.${h.role || 'system'}`)}</span></p>
                <p className="text-xs text-gray-500">{formatDate(h.at, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                {h.note && <p className="mt-1 text-xs text-gray-600">{h.note}</p>}
              </li>
            ))}
          </ol>
        </Section>
      </div>

      <aside className="space-y-6 lg:sticky lg:top-20 lg:h-fit">
        <section className="rounded-2xl bg-white p-5 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{t('bk.reference')}</p>
          <p className="mt-1 font-mono text-lg font-bold">{b.reference}</p>
          <div className="mt-3 flex flex-wrap gap-2"><BookingStatusBadge status={b.status} /><PaymentStatusBadge status={b.paymentStatus} method={b.payment.method} /></div>
          <p className="mt-3 text-xs text-gray-500">{t('bk.bookedOn', { date: formatDate(b.createdAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) })} · {t(`bk.source.${b.source}`)}</p>
          {b.status === 'pending' && b.paymentStatus === 'pending' && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{t('hostBookings.awaitingPayment')}</p>}
          {b.status === 'pending' && b.requiresApproval && b.paymentStatus !== 'pending' && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{t('hostBookings.awaitingApproval')}</p>}
          {actions.length > 0 && <div className="mt-5 space-y-2">{actions}</div>}
          {actions.length === 0 && <p className="mt-5 text-xs text-gray-500">{t('hostBookings.noActions')}</p>}
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-card">
          <h2 className="mb-1 flex items-center gap-2 font-semibold"><StickyNote className="h-4 w-4 text-gray-400" />{t('hostBookings.note')}</h2>
          <p className="mb-3 text-xs text-gray-500">{t('hostBookings.noteHint')}</p>
          <Textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
          <Button size="sm" variant="secondary" className="mt-2" disabled={note === (b.ownerNote || '')} loading={busy === 'note'}
            onClick={() => run('note', () => api.update(b.id, { ownerNote: note }), t('admin.owners.notesSaved'))}>{t('common.save')}</Button>
        </section>
        {sidebarExtra}
        {backTo}
      </aside>

      <EditBookingModal open={editing} onClose={() => setEditing(false)} booking={b} loadRooms={api.rooms}
        onSave={(body) => run('edit', () => api.update(b.id, body), t('hostBookings.updatedToast'))} />
      <ReasonModal open={reasonFor === 'reject'} onClose={() => setReasonFor(null)} title={t('hostBookings.rejectTitle')}
        text={net > 0 ? t('hostBookings.rejectRefund', { amount: money(net, b) }) : t('hostBookings.rejectText')} confirmLabel={t('hostBookings.reject')}
        onSubmit={(body) => act('reject', { reason: body.reason }, t('hostBookings.rejectedToast'))} />
      <ReasonModal open={reasonFor === 'cancel'} onClose={() => setReasonFor(null)} title={t('hostBookings.cancelTitle')}
        text={net > 0 ? (isAdmin ? t('hostBookings.cancelRefundAdmin') : t('hostBookings.cancelRefund', { amount: money(net, b) })) : t('hostBookings.cancelText')}
        refundMax={isAdmin && net > 0 ? net : undefined} currency={b.pricing.currency} confirmLabel={t('hostBookings.cancel')}
        onSubmit={(body) => act('cancel', body, (res) => (res.refund ? t('hostBookings.cancelledRefundToast', { amount: money(res.refund, b) }) : t('hostBookings.cancelledToast')))} />
    </div>
  );
}
