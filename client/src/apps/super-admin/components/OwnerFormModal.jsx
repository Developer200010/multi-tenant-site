import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyRound, RefreshCw } from 'lucide-react';
import { Button, Input, PasswordInput, PhoneInput, Select, Textarea, Modal, useToast } from '../../../components/ui';
import { validateName, validateEmail, validatePassword, validatePropertyName, validatePhone, fromE164 } from '../../../utils/validation';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage, getFieldErrors } from '../../../services/api';

const STATUSES = ['pending_payment', 'pending_review', 'active', 'rejected', 'suspended'];

// Readable random password for admin-created accounts
function generatePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
  const bytes = crypto.getRandomValues(new Uint32Array(10));
  const letters = [...bytes].slice(0, 8).map((b) => chars[b % chars.length]).join('');
  return `${letters}${(bytes[8] % 90) + 10}`;
}

const blank = {
  firstName: '', lastName: '', email: '', phone: { country: 'IT', number: '' }, password: '', propertyName: '',
  status: 'active', plan: '', billingCycle: 'monthly', language: 'it', notes: '',
};

// Create or edit a B2B owner. `owner` = detail object from the API when editing.
export default function OwnerFormModal({ open, owner, onClose, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const editing = !!owner;
  const [form, setForm] = useState(blank);
  const [plans, setPlans] = useState([]); // DB catalogue (Super Admin → Subscriptions)
  useEffect(() => { adminApi.plans().then((d) => setPlans(d.items)).catch(() => setPlans([])); }, []);
  // New owners start on the first active plan (as before), the admin can change it
  useEffect(() => {
    if (open && !owner && plans.length) setForm((f) => (f.plan ? f : { ...f, plan: plans.find((p) => p.active)?.code || '' }));
  }, [open, owner, plans]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(owner ? {
      firstName: owner.owner?.firstName || '', lastName: owner.owner?.lastName || '', email: owner.owner?.email || '',
      phone: fromE164(owner.owner?.phone, owner.owner?.phoneCountry || 'IT'), password: '', propertyName: owner.name, status: owner.status,
      plan: owner.subscription?.plan || '', billingCycle: owner.subscription?.billingCycle || 'monthly', language: 'it', notes: owner.notes || '',
    } : { ...blank, password: generatePassword() });
  }, [open, owner]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const phoneChanged = !editing || JSON.stringify(form.phone) !== JSON.stringify(fromE164(owner.owner?.phone, owner.owner?.phoneCountry || 'IT'));
    // Same rules as the public signup (phone optional here; only checked when entered/changed)
    const checks = {
      firstName: validateName(form.firstName),
      lastName: validateName(form.lastName),
      email: validateEmail(form.email),
      phone: phoneChanged ? validatePhone(form.phone, { required: false }) : '',
      password: editing && !form.password ? '' : validatePassword(form.password),
      propertyName: validatePropertyName(form.propertyName),
    };
    const clientErrors = Object.fromEntries(Object.entries(checks).filter(([, v]) => v).map(([k, v]) => [k, t(`validation.${v}`)]));
    if (Object.keys(clientErrors).length) { setErrors(clientErrors); return; }

    setSaving(true);
    setErrors({});
    const { phone, ...rest } = form;
    const body = { ...rest, plan: form.plan || null };
    if (phoneChanged) Object.assign(body, { phone: phone.number.trim(), phoneCountry: phone.country });
    if (editing) {
      // Only send the plan when changed, so a paid plan isn't replaced by a complimentary one
      if ((owner.subscription?.plan || '') === form.plan) delete body.plan;
      if (!body.password) delete body.password;
      delete body.language;
    }
    try {
      const saved = editing ? await adminApi.updateOwner(owner.id, body) : await adminApi.createOwner(body);
      toast(t(editing ? 'admin.owners.updatedToast' : 'admin.owners.createdToast'), 'success');
      onSaved(saved);
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal size="lg" open={open} onClose={onClose} title={t(editing ? 'admin.owners.editTitle' : 'admin.owners.addTitle')}
      footer={<><Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button><Button type="submit" form="owner-form" loading={saving}>{t(editing ? 'common.save' : 'admin.owners.create')}</Button></>}>
      <form id="owner-form" onSubmit={submit} className="max-h-[68vh] space-y-6 overflow-y-auto pr-1" noValidate>
        <fieldset className="space-y-4">
          <legend className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-500">{t('admin.owners.form.account')}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('auth.firstName')} value={form.firstName} onChange={set('firstName')} error={errors.firstName} />
            <Input label={t('auth.lastName')} value={form.lastName} onChange={set('lastName')} error={errors.lastName} />
            <Input label={t('auth.email')} type="email" value={form.email} onChange={set('email')} error={errors.email} />
            <PhoneInput label={t('auth.phone')} value={form.phone} onChange={(v) => setForm((f) => ({ ...f, phone: v }))} error={errors.phone} />
          </div>
          <div className="flex items-end gap-2">
            <PasswordInput
              className="flex-1"
              label={editing ? t('admin.owners.form.newPassword') : t('auth.password')}
              value={form.password}
              onChange={set('password')}
              error={errors.password}
              hint={editing ? t('admin.owners.form.newPasswordHint') : t('admin.owners.form.passwordHint')}
              autoComplete="new-password"
            />
          </div>
          <button type="button" onClick={() => setForm((f) => ({ ...f, password: generatePassword() }))} className="-mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
            {editing ? <KeyRound className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />} {t('admin.owners.form.generate')}
          </button>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-500">{t('admin.owners.form.business')}</legend>
          <Input label={t('auth.propertyName')} value={form.propertyName} onChange={set('propertyName')} error={errors.propertyName} />
          <div className="grid gap-4 sm:grid-cols-3">
            <Select label={t('admin.owners.form.status')} value={form.status} onChange={set('status')} options={STATUSES.map((s) => ({ value: s, label: t(`ownerStatus.${s}`) }))} />
            <Select label={t('admin.owners.form.plan')} value={form.plan} onChange={set('plan')} placeholder={t('admin.owners.form.noPlan')} options={plans.map((p) => ({ value: p.code, label: `${p.name}${p.active ? '' : ` (${t('plansAdmin.inactiveBadge')})`}` }))}
              hint={owner?.subscription?.stripeSubscriptionId ? t('subsAdmin.changeStripe') : undefined} />
            <Select label={t('admin.owners.form.cycle')} value={form.billingCycle} onChange={set('billingCycle')} options={['monthly', 'yearly'].map((c) => ({ value: c, label: t(`plans.${c}`) }))} disabled={!form.plan} />
          </div>
          <p className="rounded-xl bg-sand px-3 py-2 text-xs text-gray-600">{t('admin.owners.form.planNote')}</p>
          <Textarea label={t('admin.owners.form.notes')} value={form.notes} onChange={set('notes')} maxLength={2000} rows={3} hint={t('admin.owners.form.notesHint')} />
        </fieldset>
      </form>
    </Modal>
  );
}
