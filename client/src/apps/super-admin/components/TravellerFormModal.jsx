import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { Button, Input, Modal, PasswordInput, PhoneInput, Select } from '../../../components/ui';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage, getFieldErrors } from '../../../services/api';

const splitPhone = (e164) => {
  const p = e164 ? parsePhoneNumberFromString(e164) : null;
  return p ? { country: p.country || 'IT', number: p.formatNational() } : { country: 'IT', number: '' };
};

// Create or edit a traveller (visitor) account. Password is required on create, optional (reset) on edit.
export default function TravellerFormModal({ open, onClose, traveller, onSaved }) {
  const { t } = useTranslation();
  const editing = !!traveller;
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm({
      firstName: traveller?.firstName || '', lastName: traveller?.lastName || '', email: traveller?.email || '',
      phone: splitPhone(traveller?.phone), language: traveller?.language || 'it', status: traveller?.status || 'active', password: '',
    });
  }, [open, traveller]);
  if (!open || !form) return null;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    const phone = form.phone.number.trim();
    const body = {
      firstName: form.firstName, lastName: form.lastName, email: form.email, language: form.language,
      phone, ...(phone && { phoneCountry: form.phone.country }),
      ...(form.password && { password: form.password }),
      ...(editing && { status: form.status }),
    };
    if (!editing && !phone) delete body.phone;
    try {
      const res = editing ? await adminApi.updateTraveller(traveller.id, body) : await adminApi.createTraveller(body);
      onSaved(res.traveller);
      onClose();
    } catch (err) {
      setErrors({ ...getFieldErrors(err), _: getErrorMessage(err) });
    } finally { setSaving(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={t(editing ? 'travellerAdmin.editTitle' : 'travellerAdmin.newTitle')}
      footer={<><Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button><Button type="submit" form="traveller-form" loading={saving}>{t(editing ? 'common.save' : 'travellerAdmin.create')}</Button></>}>
      <form id="traveller-form" onSubmit={submit} className="space-y-4" noValidate>
        {errors._ && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errors._}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('auth.firstName')} value={form.firstName} onChange={set('firstName')} error={errors.firstName} />
          <Input label={t('auth.lastName')} value={form.lastName} onChange={set('lastName')} error={errors.lastName} />
        </div>
        <Input type="email" label={t('auth.email')} value={form.email} onChange={set('email')} error={errors.email} />
        <PhoneInput label={t('auth.phone')} value={form.phone} onChange={(v) => setForm((f) => ({ ...f, phone: v }))} error={errors.phone || errors.phoneCountry} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label={t('common.language')} value={form.language} onChange={set('language')} options={[{ value: 'it', label: 'Italiano' }, { value: 'en', label: 'English' }]} />
          {editing && <Select label={t('admin.owners.cols.status')} value={form.status} onChange={set('status')} options={['active', 'suspended'].map((s) => ({ value: s, label: t(`userStatus.${s}`) }))} />}
        </div>
        <PasswordInput label={t(editing ? 'travellerAdmin.resetPassword' : 'auth.password')} autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password}
          hint={editing ? t('travellerAdmin.resetHint') : undefined} />
      </form>
    </Modal>
  );
}
