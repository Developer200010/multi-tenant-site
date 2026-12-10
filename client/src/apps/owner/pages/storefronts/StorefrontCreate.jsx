import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Store, Check, ArrowRight } from 'lucide-react';
import { Button, Input, Select, useToast } from '../../../../components/ui';
import { storefrontsApi } from '../../../../services/catalog';
import { getErrorMessage, getFieldErrors } from '../../../../services/api';
import { ACCENT_PRESETS } from '../../../guest/storefront/theme';
import StorefrontCard from '../../../guest/storefront/StorefrontCard';
import { REGIONS, toHandle } from './fields';

export function AccentPicker({ value, onChange }) {
  const { t } = useTranslation();
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-gray-700">{t('sf.form.accent')}</p>
      <div className="flex flex-wrap items-center gap-2">
        {ACCENT_PRESETS.map((c) => (
          <button key={c} type="button" onClick={() => onChange(c)} aria-label={c} aria-pressed={value === c}
            style={{ backgroundColor: c }} className={`flex h-9 w-9 items-center justify-center rounded-full ring-offset-2 transition hover:scale-110 ${value === c ? 'ring-2 ring-ink' : ''}`}>
            {value === c && <Check className="h-4 w-4 text-white" strokeWidth={3} />}
          </button>
        ))}
        <label className="relative flex h-9 cursor-pointer items-center gap-2 rounded-full border border-gray-300 pl-1 pr-3 text-xs font-medium text-gray-600 hover:border-gray-400">
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0" />
          {t('sf.form.custom')}
        </label>
      </div>
      <p className="mt-1.5 text-xs text-gray-500">{t('sf.form.accentHint')}</p>
    </div>
  );
}

// Step 1 of a storefront: name, web address, location and colour. Everything else is filled in the editor.
export default function StorefrontCreate() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', slug: '', tagline: '', city: '', region: '', accentColor: ACCENT_PRESETS[0] });
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v, ...(k === 'name' && !slugTouched ? { slug: toHandle(v) } : {}) }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const { storefront } = await storefrontsApi.create({
        name: form.name, slug: form.slug.replace(/-+$/, '') || undefined, tagline: form.tagline, accentColor: form.accentColor,
        location: { city: form.city, region: form.region },
      });
      toast(t('sf.created'), 'success');
      navigate(`/owner/storefronts/${storefront.id}?tab=carousel&welcome=1`, { replace: true });
    } catch (err) {
      const fe = getFieldErrors(err);
      setErrors({ ...fe, city: fe['location.city'] });
      toast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const preview = {
    slug: form.slug || 'your-storefront', name: form.name || t('sf.form.namePh'), tagline: form.tagline, accentColor: form.accentColor,
    city: form.city, region: form.region, properties: 0, priceFrom: 0, rating: 0,
    cover: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=70',
  };

  return (
    <div className="mx-auto max-w-6xl animate-fade-up">
      <Link to="/owner/storefronts" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> {t('sf.back')}
      </Link>
      <h1 className="font-display text-3xl font-semibold">{t('sf.new.title')}</h1>
      <p className="mt-1 text-sm text-gray-500">{t('sf.new.text')}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <form onSubmit={submit} className="space-y-5 rounded-2xl bg-white p-5 shadow-card sm:p-8">
          <Input label={t('sf.form.name')} value={form.name} onChange={(e) => set('name', e.target.value)} placeholder={t('sf.form.namePh')} maxLength={80} error={errors.name} autoFocus />
          <div>
            <label htmlFor="sf-slug" className="mb-1.5 block text-sm font-medium text-gray-700">{t('sf.form.slug')}</label>
            <div className={`flex overflow-hidden rounded-xl border bg-white focus-within:ring-4 ${errors.slug ? 'border-red-400 focus-within:ring-red-100' : 'border-gray-300 focus-within:border-brand focus-within:ring-brand/10'}`}>
              <span className="flex items-center whitespace-nowrap border-r border-gray-200 bg-gray-50 px-3 text-sm text-gray-500">{window.location.host}/s/</span>
              <input id="sf-slug" value={form.slug} onChange={(e) => { setSlugTouched(true); set('slug', toHandle(e.target.value)); }} maxLength={60}
                className="min-w-0 flex-1 px-3 py-2.5 text-sm outline-none" placeholder="casa-sole" />
            </div>
            {errors.slug ? <p className="mt-1.5 text-xs text-red-600">{errors.slug}</p> : <p className="mt-1.5 text-xs text-gray-500">{t('sf.form.slugHint')}</p>}
          </div>
          <Input label={t('sf.form.tagline')} value={form.tagline} onChange={(e) => set('tagline', e.target.value)} placeholder={t('sf.form.taglinePh')} maxLength={140} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('sf.form.city')} value={form.city} onChange={(e) => set('city', e.target.value)} placeholder="Cagliari" error={errors.city} />
            <Select label={t('sf.form.region')} value={form.region} onChange={(e) => set('region', e.target.value)} placeholder="—" options={REGIONS.map((r) => ({ value: r, label: r }))} />
          </div>
          <AccentPicker value={form.accentColor} onChange={(v) => set('accentColor', v)} />
          <div className="flex justify-end border-t border-gray-100 pt-5">
            <Button type="submit" variant="accent" loading={saving} disabled={form.name.trim().length < 2}>{t('sf.new.submit')} <ArrowRight className="h-4 w-4" /></Button>
          </div>
        </form>

        <aside className="space-y-4">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-500"><Store className="h-4 w-4" /> {t('sf.new.preview')}</p>
          <div className="pointer-events-none"><StorefrontCard sf={preview} /></div>
          <ol className="space-y-2 rounded-2xl bg-white p-5 text-sm shadow-card">
            {['create', 'carousel', 'about', 'contact', 'publish'].map((k, i) => (
              <li key={k} className="flex items-center gap-3">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i === 0 ? 'bg-brand-accent text-white' : 'bg-gray-100 text-gray-500'}`}>{i + 1}</span>
                <span className={i === 0 ? 'font-semibold' : 'text-gray-600'}>{t(`sf.new.steps.${k}`)}</span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}
