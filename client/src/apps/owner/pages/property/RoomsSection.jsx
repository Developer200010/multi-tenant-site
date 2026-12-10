import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Pencil, Trash2, Users, BedDouble, Ruler, Layers, X } from 'lucide-react';
import { Button, Input, Select, Textarea, Switch, Modal, ConfirmDialog, EmptyState, Badge, PageLoader, useToast } from '../../../../components/ui';
import { usePropertyContext } from './PropertyContext';
import { WizardNav } from './sections';
import { getErrorMessage, getFieldErrors } from '../../../../services/api';
import { formatMoney } from '../../../../utils/format';
import { amenityIcon } from '../../../../utils/icons';
import { Chip } from './sections';

const ROOM_TYPES = ['single', 'double', 'twin', 'triple', 'family', 'suite', 'apartment', 'dorm', 'entirePlace'];
const BED_TYPES = ['single', 'double', 'queen', 'king', 'sofaBed', 'bunk'];
const ROOM_AMENITIES = ['wifi', 'aircon', 'heating', 'tv', 'privateBathroom', 'balcony', 'seaView', 'mountainView', 'minibar', 'safe', 'kitchenette', 'coffeeMaker', 'workspace', 'hairdryer'];

const euros = (cents) => (cents ? String(cents / 100) : '');
const cents = (eur) => Math.round(parseFloat(String(eur).replace(',', '.')) * 100) || 0;

const emptyRoom = { name: '', type: 'double', maxGuests: 2, beds: [{ type: 'double', count: 1 }], sizeSqm: '', quantity: 1, basePrice: '', compareAtPrice: '', description: '', amenities: ['wifi'], active: true };

function RoomModal({ open, room, onClose, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { api: propertyApi } = usePropertyContext();
  const [form, setForm] = useState(emptyRoom);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(room ? {
      ...emptyRoom, ...room, sizeSqm: room.sizeSqm ?? '', basePrice: euros(room.basePrice), compareAtPrice: euros(room.compareAtPrice),
      beds: room.beds?.length ? room.beds : emptyRoom.beds,
    } : emptyRoom);
  }, [open, room]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setBed = (i, k, v) => setForm((f) => ({ ...f, beds: f.beds.map((b, j) => (j === i ? { ...b, [k]: v } : b)) }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    const body = {
      name: form.name, type: form.type, description: form.description, maxGuests: Number(form.maxGuests),
      beds: form.beds.map((b) => ({ type: b.type, count: Number(b.count) })), quantity: Number(form.quantity),
      basePrice: cents(form.basePrice), amenities: form.amenities, active: form.active,
      ...(form.sizeSqm !== '' && { sizeSqm: Number(form.sizeSqm) }),
      ...(form.compareAtPrice !== '' && { compareAtPrice: cents(form.compareAtPrice) }),
    };
    try {
      if (room) await propertyApi.updateRoom(room._id, body);
      else await propertyApi.createRoom(body);
      onSaved(t(room ? 'rooms.updated' : 'rooms.created'));
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal size="lg" open={open} onClose={onClose} title={t(room ? "rooms.editTitle" : "rooms.addTitle")}
      footer={<><Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button><Button type="submit" form="room-form" loading={saving}>{t('common.save')}</Button></>}>
      <form id="room-form" onSubmit={submit} className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
        <Input label={t('rooms.name')} value={form.name} onChange={(e) => set('name', e.target.value)} placeholder={t('rooms.namePh')} error={errors.name} autoFocus />
        <div className="grid grid-cols-2 gap-3">
          <Select label={t('rooms.type')} value={form.type} onChange={(e) => set('type', e.target.value)} options={ROOM_TYPES.map((v) => ({ value: v, label: t(`roomTypes.${v}`) }))} />
          <Input type="number" min={1} max={30} label={t('rooms.maxGuests')} value={form.maxGuests} onChange={(e) => set('maxGuests', e.target.value)} error={errors.maxGuests} />
          <Input inputMode="decimal" label={t('rooms.price')} value={form.basePrice} onChange={(e) => set('basePrice', e.target.value)} placeholder="120" error={errors.basePrice} hint={t('rooms.priceHint')} />
          <Input inputMode="decimal" label={t('rooms.otaPrice')} value={form.compareAtPrice} onChange={(e) => set('compareAtPrice', e.target.value)} placeholder="140" hint={t('rooms.otaPriceHint')} />
          <Input type="number" min={1} label={t('rooms.quantity')} value={form.quantity} onChange={(e) => set('quantity', e.target.value)} error={errors.quantity} hint={t('rooms.quantityHint')} />
          <Input type="number" min={0} label={t('rooms.size')} value={form.sizeSqm} onChange={(e) => set('sizeSqm', e.target.value)} placeholder="20" />
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-gray-700">{t('rooms.beds')}</p>
          <div className="space-y-2">
            {form.beds.map((b, i) => (
              <div key={i} className="flex items-center gap-2">
                <Select className="flex-1" value={b.type} onChange={(e) => setBed(i, 'type', e.target.value)} options={BED_TYPES.map((v) => ({ value: v, label: t(`bedTypes.${v}`) }))} />
                <Input className="w-20" type="number" min={1} max={20} value={b.count} onChange={(e) => setBed(i, 'count', e.target.value)} aria-label={t('rooms.bedCount')} />
                <button type="button" disabled={form.beds.length === 1} onClick={() => set('beds', form.beds.filter((_, j) => j !== i))}
                  className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-red-600 disabled:opacity-30" aria-label={t('common.delete')}><X className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => set('beds', [...form.beds, { type: 'single', count: 1 }])} className="mt-2 text-sm font-semibold text-brand hover:underline">
            + {t('rooms.addBed')}
          </button>
        </div>

        <Textarea label={t('rooms.description')} value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={1500} rows={3} />
        <div>
          <p className="mb-2 text-sm font-medium text-gray-700">{t('rooms.amenities')}</p>
          <div className="flex flex-wrap gap-2">
            {ROOM_AMENITIES.map((k) => (
              <Chip key={k} icon={amenityIcon(k)} active={form.amenities.includes(k)}
                onClick={() => set('amenities', form.amenities.includes(k) ? form.amenities.filter((x) => x !== k) : [...form.amenities, k])}>
                {t(`amenities.${k}`)}
              </Chip>
            ))}
          </div>
        </div>
        <Switch label={t('rooms.active')} description={t('rooms.activeHint')} checked={form.active} onChange={(v) => set('active', v)} />
      </form>
    </Modal>
  );
}

export default function RoomsSection({ reload }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { api: propertyApi, wizard } = usePropertyContext();
  const [rooms, setRooms] = useState(null);
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new, object = edit
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => propertyApi.rooms().then((d) => setRooms(d.rooms)).catch((err) => toast(getErrorMessage(err), 'error'));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const afterChange = async (message) => {
    setEditing(undefined);
    toast(message, 'success');
    await Promise.all([load(), reload()]); // refresh rooms + checklist/price summary
  };

  const remove = async () => {
    setBusy(true);
    try {
      await propertyApi.deleteRoom(toDelete._id);
      setToDelete(null);
      await afterChange(t('rooms.deleted'));
    } catch (err) {
      toast(getErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!rooms) return <PageLoader />;
  const units = rooms.reduce((s, r) => s + (r.quantity || 1), 0);

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 border-b border-gray-100 pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">{t('rooms.title')}</h2>
          <p className="mt-1 text-sm text-gray-500">{t('rooms.text', { types: rooms.length, units })}</p>
        </div>
        <Button onClick={() => setEditing(null)} className="shrink-0"><Plus className="h-4 w-4" /> {t('rooms.add')}</Button>
      </div>

      {rooms.length === 0 ? (
        <EmptyState icon={BedDouble} title={t('rooms.emptyTitle')} text={t('rooms.emptyText')}
          action={<Button onClick={() => setEditing(null)}><Plus className="h-4 w-4" /> {t('rooms.add')}</Button>} />
      ) : (
        <ul className="space-y-3">
          {rooms.map((r) => (
            <li key={r._id} className={`flex flex-col gap-4 rounded-2xl border border-gray-200 p-4 sm:flex-row sm:items-center ${r.active ? '' : 'opacity-60'}`}>
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{r.name}</h3>
                  <Badge tone="brand">{t(`roomTypes.${r.type}`)}</Badge>
                  {!r.active && <Badge>{t('rooms.inactive')}</Badge>}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
                  <span className="flex items-center gap-1.5"><Users className="h-4 w-4" /> {t('rooms.guestsN', { count: r.maxGuests })}</span>
                  <span className="flex items-center gap-1.5"><BedDouble className="h-4 w-4" /> {r.beds.map((b) => `${b.count}× ${t(`bedTypes.${b.type}`)}`).join(', ')}</span>
                  {r.sizeSqm ? <span className="flex items-center gap-1.5"><Ruler className="h-4 w-4" /> {r.sizeSqm} m²</span> : null}
                  <span className="flex items-center gap-1.5"><Layers className="h-4 w-4" /> {t('rooms.unitsN', { count: r.quantity })}</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <div className="text-right">
                  <p className="text-lg font-bold">{formatMoney(r.basePrice)}</p>
                  <p className="text-xs text-gray-500">{t('stay.perNight')}{r.compareAtPrice ? ` · OTA ${formatMoney(r.compareAtPrice)}` : ''}</p>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => setEditing(r)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-ink" aria-label={t('common.edit')}><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => setToDelete(r)} className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600" aria-label={t('common.delete')}><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {wizard && <WizardNav onNext={() => wizard.next()} hint={rooms.length === 0 ? t('wizard.roomsHint') : ''} />}

      <RoomModal open={editing !== undefined} room={editing} onClose={() => setEditing(undefined)} onSaved={afterChange} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} loading={busy}
        title={t('rooms.deleteTitle')} message={t('rooms.deleteText', { name: toDelete?.name })} confirmLabel={t('common.delete')} />
    </div>
  );
}
