import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, Modal, Textarea, Switch } from '../../../components/ui';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage, getFieldErrors } from '../../../services/api';

const toEuros = (cents) => (cents === null || cents === undefined ? '' : (cents / 100).toFixed(2));
const toCents = (v) => (v === '' || v === null ? null : Math.round(Number(v) * 100));
const toLimit = (v) => (v === '' || v === null ? null : Number(v));

const EMPTY = {
  code: '', name: '', description: '', monthly: '', yearly: '',
  storefronts: '1', properties: '1', rooms: '5', features: '', popular: false, active: true, sortOrder: '0',
};

// Create / edit a subscription plan. Empty price = cycle not offered; empty limit = unlimited.
export default function PlanFormModal({ open, onClose, plan, onSaved }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const editing = !!plan;

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(plan ? {
      code: plan.code, name: plan.name, description: plan.description || '',
      monthly: toEuros(plan.prices.monthly), yearly: toEuros(plan.prices.yearly),
      storefronts: plan.limits.storefronts ?? '', properties: plan.limits.properties ?? '', rooms: plan.limits.rooms ?? '',
      features: (plan.features || []).join('\n'), popular: !!plan.popular, active: plan.active, sortOrder: String(plan.sortOrder ?? 0),
    } : EMPTY);
  }, [open, plan]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    const body = {
      name: form.name, description: form.description,
      prices: { monthly: toCents(form.monthly), yearly: toCents(form.yearly) },
      limits: { storefronts: toLimit(form.storefronts), properties: toLimit(form.properties), rooms: toLimit(form.rooms) },
      features: form.features.split('\n').map((s) => s.trim()).filter(Boolean),
      popular: form.popular, active: form.active, sortOrder: Number(form.sortOrder) || 0,
      ...(!editing && { code: form.code }),
    };
    try {
      const res = editing ? await adminApi.updatePlan(plan.id, body) : await adminApi.createPlan(body);
      onSaved(res.plan);
      onClose();
    } catch (err) {
      setErrors({ ...getFieldErrors(err), _: getErrorMessage(err) });
    } finally { setSaving(false); }
  };

  return (
    <Modal open={open} onClose={onClose} size="lg" title={t(editing ? 'plansAdmin.editTitle' : 'plansAdmin.newTitle')}
      footer={<><Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button><Button type="submit" form="plan-form" loading={saving}>{t(editing ? 'common.save' : 'plansAdmin.create')}</Button></>}>
      <form id="plan-form" onSubmit={submit} className="max-h-[68vh] space-y-5 overflow-y-auto px-1" noValidate>
        {errors._ && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errors._}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('plansAdmin.name')} value={form.name} onChange={set('name')} error={errors.name} placeholder="Professional" />
          <Input label={t('plansAdmin.code')} value={form.code} onChange={set('code')} error={errors.code} disabled={editing}
            hint={t(editing ? 'plansAdmin.codeLocked' : 'plansAdmin.codeHint')} placeholder="professional" />
        </div>
        <Textarea label={t('plansAdmin.description')} rows={2} maxLength={300} value={form.description} onChange={set('description')} />

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('plansAdmin.pricing')}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input type="number" min="0" step="0.01" label={t('plansAdmin.monthly')} value={form.monthly} onChange={set('monthly')} error={errors['prices.monthly']} hint={t('plansAdmin.priceHint')} />
            <Input type="number" min="0" step="0.01" label={t('plansAdmin.yearly')} value={form.yearly} onChange={set('yearly')} error={errors['prices.yearly']} hint={t('plansAdmin.priceHint')} />
          </div>
          {editing && <p className="mt-2 text-xs text-gray-500">{t('plansAdmin.priceChangeNote')}</p>}
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('plansAdmin.limits')}</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input type="number" min="0" label={t('plansAdmin.maxStorefronts')} value={form.storefronts} onChange={set('storefronts')} error={errors['limits.storefronts']} placeholder="∞" />
            <Input type="number" min="0" label={t('plansAdmin.maxProperties')} value={form.properties} onChange={set('properties')} error={errors['limits.properties']} placeholder="∞" />
            <Input type="number" min="0" label={t('plansAdmin.maxRooms')} value={form.rooms} onChange={set('rooms')} error={errors['limits.rooms']} placeholder="∞" />
          </div>
          <p className="mt-2 text-xs text-gray-500">{t('plansAdmin.limitHint')}</p>
        </fieldset>

        <Textarea label={t('plansAdmin.features')} rows={5} value={form.features} onChange={set('features')} hint={t('plansAdmin.featuresHint')} />
        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_140px] sm:items-start">
          <div className="rounded-xl border border-gray-200 px-4 py-3"><Switch label={t('plansAdmin.active')} description={t('plansAdmin.activeHint')} checked={form.active} onChange={(v) => setForm((f) => ({ ...f, active: v }))} /></div>
          <div className="rounded-xl border border-gray-200 px-4 py-3"><Switch label={t('plansAdmin.popular')} description={t('plansAdmin.popularHint')} checked={form.popular} onChange={(v) => setForm((f) => ({ ...f, popular: v }))} /></div>
          <Input type="number" min="0" label={t('plansAdmin.order')} value={form.sortOrder} onChange={set('sortOrder')} />
        </div>
      </form>
    </Modal>
  );
}
