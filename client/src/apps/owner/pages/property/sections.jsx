import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Star, Check, ArrowLeft, ArrowRight, Store, Plus } from 'lucide-react';
import { storefrontsApi } from '../../../../services/catalog';
import { Button, Input, Select, Textarea, Switch, useToast } from '../../../../components/ui';
import { usePropertyContext } from './PropertyContext';
import { getErrorMessage, getFieldErrors } from '../../../../services/api';
import { categoryIcon, amenityIcon } from '../../../../utils/icons';

const REGIONS = [
  'Abruzzo', 'Basilicata', 'Calabria', 'Campania', 'Emilia-Romagna', 'Friuli-Venezia Giulia', 'Lazio', 'Liguria',
  'Lombardia', 'Marche', 'Molise', 'Piemonte', 'Puglia', 'Sardegna', 'Sicilia', 'Toscana', 'Trentino-Alto Adige',
  'Umbria', "Valle d'Aosta", 'Veneto',
];
const LANGS = ['it', 'en', 'de', 'fr', 'es'];

// Shared save logic for every section: PATCH partial data, surface field errors.
// In the wizard a successful save moves to the next step.
function useSectionSave(onSaved) {
  const toast = useToast();
  const { api, wizard } = usePropertyContext();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const save = async (body) => {
    setSaving(true);
    setErrors({});
    try {
      const data = await api.update(body);
      onSaved(data, wizard ? null : undefined);
      if (wizard) await wizard.next(data);
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };
  return { save, saving, errors };
}

export function SectionHeader({ title, text }) {
  return (
    <div className="mb-6 border-b border-gray-100 pb-5">
      <h2 className="text-xl font-semibold">{title}</h2>
      {text && <p className="mt-1 text-sm text-gray-500">{text}</p>}
    </div>
  );
}

function SaveBar({ saving, dirty }) {
  const { t } = useTranslation();
  const { wizard } = usePropertyContext();
  if (wizard) return <WizardNav saving={saving} />;
  return (
    <div className="mt-8 flex items-center justify-end gap-3 border-t border-gray-100 pt-5">
      {dirty && <span className="text-xs text-amber-700">{t('property.unsaved')}</span>}
      <Button type="submit" loading={saving} disabled={!dirty}>{t('common.save')}</Button>
    </div>
  );
}

// Back / Continue footer used by every wizard step. Without onNext it submits the surrounding form.
export function WizardNav({ saving, onNext, nextDisabled, hint }) {
  const { t } = useTranslation();
  const { wizard } = usePropertyContext();
  return (
    <div className="mt-8 flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
      {wizard.first ? <span /> : (
        <Button type="button" variant="ghost" onClick={wizard.back}><ArrowLeft className="h-4 w-4" /> {t('common.back')}</Button>
      )}
      <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
        {hint && <span className="text-xs text-gray-500 sm:mr-2">{hint}</span>}
        <Button type={onNext ? 'button' : 'submit'} onClick={onNext} loading={saving} disabled={nextDisabled} variant="accent">
          {wizard.nextLabel || t('wizard.continue')} <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// Toggle chip used for themes, languages and amenities
export function Chip({ active, onClick, icon: Icon, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${
        active ? 'border-brand bg-brand-light font-semibold text-brand' : 'border-gray-200 text-gray-700 hover:border-gray-400'}`}
    >
      {Icon && <Icon className="h-4 w-4" />}
      {children}
      {active && <Check className="h-3.5 w-3.5" />}
    </button>
  );
}

const toggle = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const idStr = (v) => (v ? String(v) : '');

// Which of the owner's storefronts this property is listed in
function StorefrontPicker({ value, onChange, error }) {
  const { t } = useTranslation();
  const [items, setItems] = useState(null);
  useEffect(() => {
    storefrontsApi.list().then((d) => {
      setItems(d.items);
      if (!value && d.items[0]) onChange(String(d.items[0].id));
    }).catch(() => setItems([]));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!items) return <div className="h-20 animate-pulse rounded-xl bg-gray-100" />;
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-gray-700">{t('sf.picker.label')}</p>
      {items.length === 0 ? (
        <div className="flex flex-col gap-3 rounded-xl border-2 border-dashed border-gray-200 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <span className="text-gray-600">{t('sf.picker.none')}</span>
          <Link to="/owner/storefronts/new" className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"><Plus className="h-4 w-4" /> {t('sf.create')}</Link>
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {items.map((s) => {
            const active = value === String(s.id);
            return (
              <button key={s.id} type="button" onClick={() => onChange(String(s.id))} aria-pressed={active}
                className={`flex items-center gap-3 rounded-xl border-2 p-3 text-left transition ${active ? 'border-brand bg-brand-light' : 'border-gray-200 hover:border-gray-400'}`}>
                {s.logo ? <img src={s.logo} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
                  : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-brand ring-1 ring-gray-200"><Store className="h-4 w-4" /></span>}
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{s.name}</span>
                  <span className="block truncate text-xs text-gray-500">/s/{s.slug}</span>
                </span>
                {active && <Check className="ml-auto h-4 w-4 shrink-0 text-brand" />}
              </button>
            );
          })}
        </div>
      )}
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
      <p className="mt-1.5 text-xs text-gray-500">{t('sf.picker.hint')}</p>
    </div>
  );
}

// ——— Basics ———
export function BasicsSection({ property, meta, onSaved }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage === 'en' ? 'en' : 'it';
  const [params] = useSearchParams();
  const initial = {
    storefrontId: idStr(property.storefrontId) || params.get('storefront') || '',
    name: property.name || '', tagline: property.tagline || '', description: property.description || '',
    categoryId: idStr(property.categoryId), subcategoryId: idStr(property.subcategoryId),
    themeIds: (property.themeIds || []).map(String), starRating: property.starRating || 0, languages: property.languages || [],
  };
  const [form, setForm] = useState(initial);
  const { save, saving, errors } = useSectionSave(onSaved);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const type = meta.types.find((x) => x.id === form.categoryId);

  const submit = (e) => {
    e.preventDefault();
    save({ ...form, storefrontId: form.storefrontId || undefined, categoryId: form.categoryId || null, subcategoryId: form.subcategoryId || null, starRating: Number(form.starRating) });
  };

  return (
    <form onSubmit={submit}>
      <SectionHeader title={t('property.basics.title')} text={t('property.basics.text')} />
      <div className="space-y-5">
        <StorefrontPicker value={form.storefrontId} onChange={(v) => setForm((f) => ({ ...f, storefrontId: v }))} error={errors.storefrontId} />
        <Input label={t('property.basics.name')} value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} maxLength={120} />
        <Input label={t('property.basics.tagline')} value={form.tagline} onChange={(e) => set('tagline', e.target.value)} placeholder={t('property.basics.taglinePh')} maxLength={140} hint={t('property.basics.taglineHint')} />

        <div>
          <p className="mb-2 text-sm font-medium text-gray-700">{t('property.basics.type')}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {meta.types.map((c) => {
              const Icon = categoryIcon(c.icon);
              const active = form.categoryId === c.id;
              return (
                <button key={c.id} type="button" onClick={() => setForm((f) => ({ ...f, categoryId: c.id, subcategoryId: f.categoryId === c.id ? f.subcategoryId : '' }))}
                  className={`flex items-center gap-3 rounded-xl border-2 p-3.5 text-left transition ${active ? 'border-brand bg-brand-light' : 'border-gray-200 hover:border-gray-400'}`}>
                  <Icon className={`h-6 w-6 ${active ? 'text-brand' : 'text-gray-500'}`} />
                  <span className="text-sm font-semibold">{c.name[lng]}</span>
                </button>
              );
            })}
          </div>
          {errors.categoryId && <p className="mt-1.5 text-xs text-red-600">{errors.categoryId}</p>}
        </div>

        {type?.children?.length > 0 && (
          <Select
            label={t('property.basics.subtype')}
            value={form.subcategoryId}
            onChange={(e) => set('subcategoryId', e.target.value)}
            placeholder={t('property.basics.subtypePh')}
            options={type.children.map((s) => ({ value: s.id, label: s.name[lng] }))}
            error={errors.subcategoryId}
          />
        )}

        <div>
          <p className="mb-2 text-sm font-medium text-gray-700">{t('property.basics.stars')}</p>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => set('starRating', form.starRating === n ? 0 : n)} aria-label={`${n}`}
                className="rounded-lg p-1 transition hover:scale-110">
                <Star className={`h-7 w-7 ${n <= form.starRating ? 'fill-sun text-sun' : 'text-gray-300'}`} />
              </button>
            ))}
            <span className="ml-2 self-center text-xs text-gray-500">{form.starRating ? t('property.basics.starsN', { count: form.starRating }) : t('property.basics.noStars')}</span>
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-gray-700">{t('property.basics.themes')}</p>
          <div className="flex flex-wrap gap-2">
            {meta.themes.map((th) => (
              <Chip key={th.id} icon={categoryIcon(th.icon)} active={form.themeIds.includes(th.id)} onClick={() => set('themeIds', toggle(form.themeIds, th.id))}>
                {th.name[lng]}
              </Chip>
            ))}
          </div>
        </div>

        <Textarea
          label={t('property.basics.description')}
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
          maxLength={5000}
          rows={7}
          placeholder={t('property.basics.descriptionPh')}
          error={errors.description}
          hint={form.description.length < 80 ? t('property.basics.descriptionMin', { count: 80 - form.description.length }) : `${form.description.length}/5000`}
        />

        <div>
          <p className="mb-2 text-sm font-medium text-gray-700">{t('property.basics.languages')}</p>
          <div className="flex flex-wrap gap-2">
            {LANGS.map((l) => <Chip key={l} active={form.languages.includes(l)} onClick={() => set('languages', toggle(form.languages, l))}>{t(`languages.${l}`)}</Chip>)}
          </div>
        </div>
      </div>
      <SaveBar saving={saving} dirty={dirty} />
    </form>
  );
}

// ——— Location & contact ———
export function LocationSection({ property, onSaved }) {
  const { t } = useTranslation();
  const a = property.address || {};
  const c = property.contact || {};
  const initial = {
    address: { line1: a.line1 || '', city: a.city || '', region: a.region || '', postalCode: a.postalCode || '', country: a.country || 'IT' },
    contact: { phone: c.phone || '', email: c.email || '', website: c.website || '' },
  };
  const [form, setForm] = useState(initial);
  const { save, saving, errors } = useSectionSave(onSaved);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const setA = (k) => (e) => setForm((f) => ({ ...f, address: { ...f.address, [k]: e.target.value } }));
  const setC = (k) => (e) => setForm((f) => ({ ...f, contact: { ...f.contact, [k]: e.target.value } }));

  return (
    <form onSubmit={(e) => { e.preventDefault(); save(form); }}>
      <SectionHeader title={t('property.location.title')} text={t('property.location.text')} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Input className="sm:col-span-2" label={t('property.location.line1')} value={form.address.line1} onChange={setA('line1')} placeholder="Via Roma 12" error={errors['address.line1']} />
        <Input label={t('property.location.city')} value={form.address.city} onChange={setA('city')} error={errors['address.city']} />
        <Input label={t('property.location.postalCode')} value={form.address.postalCode} onChange={setA('postalCode')} />
        <Select label={t('property.location.region')} value={form.address.region} onChange={setA('region')} placeholder={t('property.location.regionPh')} options={REGIONS.map((r) => ({ value: r, label: r }))} />
        <Select label={t('property.location.country')} value={form.address.country} onChange={setA('country')} options={[{ value: 'IT', label: 'Italia' }]} />
      </div>
      <h3 className="mb-4 mt-8 font-semibold">{t('property.location.contact')}</h3>
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label={t('auth.phone')} type="tel" value={form.contact.phone} onChange={setC('phone')} />
        <Input label={t('auth.email')} type="email" value={form.contact.email} onChange={setC('email')} error={errors['contact.email']} />
        <Input className="sm:col-span-2" label={t('property.location.website')} value={form.contact.website} onChange={setC('website')} placeholder="https://" error={errors['contact.website']} />
      </div>
      <SaveBar saving={saving} dirty={dirty} />
    </form>
  );
}

// ——— Amenities ———
export function AmenitiesSection({ property, meta, onSaved }) {
  const { t } = useTranslation();
  const initial = property.amenities || [];
  const [selected, setSelected] = useState(initial);
  const { save, saving } = useSectionSave(onSaved);
  const dirty = JSON.stringify([...selected].sort()) !== JSON.stringify([...initial].sort());

  return (
    <form onSubmit={(e) => { e.preventDefault(); save({ amenities: selected }); }}>
      <SectionHeader title={t('property.amenities.title')} text={t('property.amenities.text', { count: selected.length })} />
      <div className="space-y-7">
        {Object.entries(meta.amenityGroups).map(([group, keys]) => (
          <div key={group}>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-gray-500">{t(`amenityGroups.${group}`)}</h3>
            <div className="flex flex-wrap gap-2">
              {keys.map((k) => <Chip key={k} icon={amenityIcon(k)} active={selected.includes(k)} onClick={() => setSelected((s) => toggle(s, k))}>{t(`amenities.${k}`)}</Chip>)}
            </div>
          </div>
        ))}
      </div>
      <SaveBar saving={saving} dirty={dirty} />
    </form>
  );
}

// ——— Policies & house rules ———
const CANCELLATION = ['flexible', 'moderate', 'strict', 'nonRefundable'];

export function PoliciesSection({ property, onSaved }) {
  const { t } = useTranslation();
  const p = property.policies || {};
  const initial = {
    checkIn: { from: property.checkIn?.from || '15:00', until: property.checkIn?.until || '20:00' },
    checkOut: { until: property.checkOut?.until || '11:00' },
    policies: {
      cancellation: p.cancellation || 'moderate', childrenAllowed: p.childrenAllowed ?? true, petsAllowed: !!p.petsAllowed,
      smokingAllowed: !!p.smokingAllowed, partiesAllowed: !!p.partiesAllowed,
    },
    houseRules: property.houseRules || '',
    booking: { paymentMode: property.booking?.paymentMode || 'property', instantBook: property.booking?.instantBook ?? true },
  };
  const [form, setForm] = useState(initial);
  const { save, saving, errors } = useSectionSave(onSaved);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const setPol = (k, v) => setForm((f) => ({ ...f, policies: { ...f.policies, [k]: v } }));

  return (
    <form onSubmit={(e) => { e.preventDefault(); save(form); }}>
      <SectionHeader title={t('property.policies.title')} text={t('property.policies.text')} />
      <div className="grid gap-5 sm:grid-cols-3">
        <Input type="time" label={t('property.policies.checkInFrom')} value={form.checkIn.from} onChange={(e) => setForm((f) => ({ ...f, checkIn: { ...f.checkIn, from: e.target.value } }))} error={errors['checkIn.from']} />
        <Input type="time" label={t('property.policies.checkInUntil')} value={form.checkIn.until} onChange={(e) => setForm((f) => ({ ...f, checkIn: { ...f.checkIn, until: e.target.value } }))} error={errors['checkIn.until']} />
        <Input type="time" label={t('property.policies.checkOutUntil')} value={form.checkOut.until} onChange={(e) => setForm((f) => ({ ...f, checkOut: { until: e.target.value } }))} error={errors['checkOut.until']} />
      </div>

      <h3 className="mb-3 mt-8 font-semibold">{t('property.policies.cancellation')}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {CANCELLATION.map((c) => (
          <label key={c} className={`cursor-pointer rounded-xl border-2 p-4 transition ${form.policies.cancellation === c ? 'border-brand bg-brand-light' : 'border-gray-200 hover:border-gray-400'}`}>
            <input type="radio" name="cancellation" value={c} checked={form.policies.cancellation === c} onChange={() => setPol('cancellation', c)} className="sr-only" />
            <span className="block text-sm font-semibold">{t(`cancellation.${c}.name`)}</span>
            <span className="mt-1 block text-xs text-gray-600">{t(`cancellation.${c}.text`)}</span>
          </label>
        ))}
      </div>

      <h3 className="mb-1 mt-8 font-semibold">{t('property.bookingSettings.title')}</h3>
      <p className="mb-3 text-sm text-gray-500">{t('property.bookingSettings.text')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {['property', 'online'].map((m) => (
          <label key={m} className={`cursor-pointer rounded-xl border-2 p-4 transition ${form.booking.paymentMode === m ? 'border-brand bg-brand-light' : 'border-gray-200 hover:border-gray-400'}`}>
            <input type="radio" name="paymentMode" value={m} checked={form.booking.paymentMode === m} onChange={() => setForm((f) => ({ ...f, booking: { ...f.booking, paymentMode: m } }))} className="sr-only" />
            <span className="block text-sm font-semibold">{t(`property.bookingSettings.${m}`)}</span>
            <span className="mt-1 block text-xs text-gray-600">{t(`property.bookingSettings.${m}Text`)}</span>
          </label>
        ))}
      </div>
      <div className="mt-3 rounded-xl border border-gray-200 px-4 py-3.5">
        <Switch label={t('property.bookingSettings.instant')} description={t(form.booking.instantBook ? 'property.bookingSettings.instantOn' : 'property.bookingSettings.instantOff')}
          checked={form.booking.instantBook} onChange={(v) => setForm((f) => ({ ...f, booking: { ...f.booking, instantBook: v } }))} />
      </div>

      <h3 className="mb-3 mt-8 font-semibold">{t('property.policies.rules')}</h3>
      <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 px-4">
        {['childrenAllowed', 'petsAllowed', 'smokingAllowed', 'partiesAllowed'].map((k) => (
          <div key={k} className="py-3.5"><Switch label={t(`property.policies.${k}`)} checked={form.policies[k]} onChange={(v) => setPol(k, v)} /></div>
        ))}
      </div>
      <Textarea className="mt-5" label={t('property.policies.houseRules')} value={form.houseRules} maxLength={2000} rows={5}
        onChange={(e) => setForm((f) => ({ ...f, houseRules: e.target.value }))} placeholder={t('property.policies.houseRulesPh')} />
      <SaveBar saving={saving} dirty={dirty} />
    </form>
  );
}
