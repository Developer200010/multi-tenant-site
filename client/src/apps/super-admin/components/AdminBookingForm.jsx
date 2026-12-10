import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, Modal, Select, Textarea } from '../../../components/ui';
import { adminBookingsApi } from '../../../services/catalog';
import { getErrorMessage, getFieldErrors } from '../../../services/api';
import { nightsBetween, todayIso, addDaysIso } from '../../../utils/format';

const EMPTY = () => ({
  propertyId: '', roomId: '', checkIn: todayIso(), checkOut: addDaysIso(todayIso(), 1), adults: '2', children: '0',
  guestUserId: '', firstName: '', lastName: '', email: '', phone: '', specialRequests: '',
  status: 'confirmed', paymentStatus: 'unpaid', total: '', ownerNote: '',
});

// Super Admin: create a booking on any property, for an existing traveller or a walk-in guest.
export default function AdminBookingForm({ open, onClose, onCreated, defaultTravellerId }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(EMPTY);
  const [props, setProps] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [travellers, setTravellers] = useState([]);
  const [propQ, setPropQ] = useState('');
  const [travQ, setTravQ] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (open) { setForm({ ...EMPTY(), guestUserId: defaultTravellerId || '' }); setErrors({}); } }, [open, defaultTravellerId]);
  useEffect(() => {
    if (!open) return undefined;
    const id = setTimeout(() => adminBookingsApi.propertyOptions(propQ).then((d) => setProps(d.items)).catch(() => {}), 250);
    return () => clearTimeout(id);
  }, [open, propQ]);
  useEffect(() => {
    if (!open) return undefined;
    const id = setTimeout(() => adminBookingsApi.travellerOptions(travQ).then((d) => setTravellers(d.items)).catch(() => {}), 250);
    return () => clearTimeout(id);
  }, [open, travQ]);
  useEffect(() => {
    setRooms([]);
    if (form.propertyId) adminBookingsApi.rooms(form.propertyId).then((d) => setRooms(d.rooms)).catch(() => {});
  }, [form.propertyId]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const room = rooms.find((r) => r._id === form.roomId);
  const nights = nightsBetween(form.checkIn, form.checkOut);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const res = await adminBookingsApi.create({
        propertyId: form.propertyId, roomId: form.roomId, checkIn: form.checkIn, checkOut: form.checkOut,
        adults: Number(form.adults), children: Number(form.children), guestUserId: form.guestUserId || undefined,
        guest: {
          ...(form.firstName && { firstName: form.firstName }), ...(form.lastName && { lastName: form.lastName }),
          ...(form.email && { email: form.email }), ...(form.phone && { phone: form.phone }), ...(form.specialRequests && { specialRequests: form.specialRequests }),
        },
        status: form.status, paymentStatus: form.paymentStatus,
        ...(form.total !== '' && { total: Math.round(Number(form.total) * 100) }),
        ...(form.ownerNote && { ownerNote: form.ownerNote }),
      });
      onCreated(res.booking);
      onClose();
    } catch (err) {
      setErrors({ ...getFieldErrors(err), _: getErrorMessage(err) });
    } finally { setSaving(false); }
  };

  return (
    <Modal open={open} onClose={onClose} size="lg" title={t('bookingsAdmin.newTitle')}
      footer={<><Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button><Button type="submit" form="admin-booking" loading={saving}>{t('bookingsAdmin.create')}</Button></>}>
      <form id="admin-booking" onSubmit={submit} className="max-h-[68vh] space-y-5 overflow-y-auto px-1" noValidate>
        {errors._ && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errors._}</p>}
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <Input label={t('bookingsAdmin.findProperty')} value={propQ} onChange={(e) => setPropQ(e.target.value)} placeholder={t('bookingsAdmin.searchPh')} />
          <Select label={t('bookingsAdmin.property')} value={form.propertyId} onChange={(e) => setForm((f) => ({ ...f, propertyId: e.target.value, roomId: '' }))} error={errors.propertyId}
            placeholder={t('bookingsAdmin.choose')} options={props.map((p) => ({ value: p.id, label: `${p.name}${p.city ? ` · ${p.city}` : ''} — ${p.tenant || ''}` }))} />
          <Select label={t('bk.room')} value={form.roomId} onChange={set('roomId')} error={errors.roomId} placeholder={t('bookingsAdmin.choose')}
            options={rooms.map((r) => ({ value: r._id, label: `${r.name} (${t('rooms.guestsN', { count: r.maxGuests })})` }))} />
          <div className="grid grid-cols-2 gap-4">
            <Input type="number" min={1} label={t('bk.adults')} value={form.adults} onChange={set('adults')} error={errors.adults} />
            <Input type="number" min={0} label={t('bk.children')} value={form.children} onChange={set('children')} />
          </div>
          <Input type="date" label={t('bk.checkIn')} value={form.checkIn} onChange={set('checkIn')} error={errors.checkIn} />
          <Input type="date" label={t('bk.checkOut')} value={form.checkOut} min={form.checkIn} onChange={set('checkOut')} error={errors.checkOut}
            hint={room ? `${t('bk.nights', { count: nights })} · ${((room.basePrice * nights) / 100).toFixed(2)} €` : undefined} />
        </fieldset>

        <fieldset className="space-y-4 rounded-xl border border-gray-200 p-4">
          <legend className="px-1 text-sm font-semibold">{t('bk.leadGuest')}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('bookingsAdmin.findTraveller')} value={travQ} onChange={(e) => setTravQ(e.target.value)} placeholder={t('bookingsAdmin.searchPh')} />
            <Select label={t('bookingsAdmin.traveller')} value={form.guestUserId} onChange={set('guestUserId')} error={errors.guestUserId}
              placeholder={t('bookingsAdmin.noAccount')} options={travellers.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName} · ${u.email}` }))} />
          </div>
          <p className="text-xs text-gray-500">{t('bookingsAdmin.guestHint')}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('auth.firstName')} value={form.firstName} onChange={set('firstName')} error={errors['guest.firstName']} />
            <Input label={t('auth.lastName')} value={form.lastName} onChange={set('lastName')} error={errors['guest.lastName']} />
            <Input type="email" label={t('auth.email')} value={form.email} onChange={set('email')} error={errors['guest.email']} />
            <Input label={t('bk.phone')} value={form.phone} onChange={set('phone')} />
          </div>
          <Textarea label={t('bk.specialRequests')} rows={2} maxLength={1000} value={form.specialRequests} onChange={set('specialRequests')} />
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-3">
          <Select label={t('bk.status')} value={form.status} onChange={set('status')} options={['confirmed', 'pending', 'completed'].map((s) => ({ value: s, label: t(`bookingStatus.${s}`) }))} />
          <Select label={t('bk.payment')} value={form.paymentStatus} onChange={set('paymentStatus')} options={['unpaid', 'paid'].map((s) => ({ value: s, label: t(`bookingPayment.${s}`) }))} />
          <Input type="number" step="0.01" min="0" label={t('bookingsAdmin.totalOverride')} value={form.total} onChange={set('total')} hint={t('hostBookings.autoPrice')} />
        </fieldset>
        <Textarea label={t('hostBookings.note')} rows={2} maxLength={2000} value={form.ownerNote} onChange={set('ownerNote')} />
      </form>
    </Modal>
  );
}
