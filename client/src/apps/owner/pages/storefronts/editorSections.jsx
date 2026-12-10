import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Upload, Trash2, ArrowLeft, ArrowRight, ImagePlus, X, Plus, Building2, Pencil, ExternalLink, Mail, Phone, Inbox,
  MailOpen, Check, Store, CalendarDays, Users, Reply,
} from 'lucide-react';
import { Button, Input, Select, Textarea, Badge, ConfirmDialog, EmptyState, useToast } from '../../../../components/ui';
import { getErrorMessage, getFieldErrors } from '../../../../services/api';
import { propertyApi } from '../../../../services/catalog';
import { formatDate, formatMoney } from '../../../../utils/format';
import { StorefrontAvatar } from '../../../guest/storefront/StorefrontCard';
import { SOCIALS } from '../../../guest/storefront/SocialIcons';
import { AccentPicker } from './StorefrontCreate';
import { REGIONS, LANGS, toHandle } from './fields';

export function SectionHeader({ title, text, action }) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-gray-100 pb-5 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h2 className="text-xl font-semibold">{title}</h2>
        {text && <p className="mt-1 text-sm text-gray-500">{text}</p>}
      </div>
      {action}
    </div>
  );
}

// PATCH a partial storefront and surface field errors
function useSave(api, onSaved) {
  const { t } = useTranslation();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const save = async (body) => {
    setSaving(true);
    setErrors({});
    try {
      const data = await api.update(body);
      onSaved(data.storefront);
      toast(t('sf.saved'), 'success');
      return true;
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast(getErrorMessage(err), 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };
  return { save, saving, errors };
}

function SaveBar({ saving, dirty }) {
  const { t } = useTranslation();
  return (
    <div className="sticky bottom-0 -mx-5 mt-8 flex items-center justify-end gap-3 border-t border-gray-100 bg-white/95 px-5 py-4 backdrop-blur sm:-mx-8 sm:px-8">
      {dirty && <span className="text-xs text-amber-700">{t('property.unsaved')}</span>}
      <Button type="submit" loading={saving} disabled={!dirty}>{t('common.save')}</Button>
    </div>
  );
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ——— Branding: name, web address, tagline, logo, colour ———
export function BrandingSection({ sf, api, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const initial = { name: sf.name || '', slug: sf.slug || '', tagline: sf.tagline || '', accentColor: sf.accentColor || '#0f4c5c' };
  const [form, setForm] = useState(initial);
  const [logoBusy, setLogoBusy] = useState(false);
  const fileRef = useRef(null);
  const { save, saving, errors } = useSave(api, onSaved);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const uploadLogo = async (file) => {
    if (!file) return;
    setLogoBusy(true);
    try {
      onSaved((await api.uploadLogo(file)).storefront);
      toast(t('sf.logo.updated'), 'success');
    } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setLogoBusy(false); }
  };
  const removeLogo = async () => {
    setLogoBusy(true);
    try { onSaved((await api.removeLogo()).storefront); } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setLogoBusy(false); }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); save({ ...form, slug: form.slug.replace(/-+$/, '') }); }}>
      <SectionHeader title={t('sf.tabs2.branding')} text={t('sf.branding.text')} />
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <StorefrontAvatar sf={{ ...sf, ...form }} className="h-24 w-24 text-3xl" ring="ring-1 ring-gray-200" />
          <div>
            <p className="text-sm font-medium text-gray-700">{t('sf.logo.label')}</p>
            <p className="text-xs text-gray-500">{t('sf.logo.hint')}</p>
            <div className="mt-3 flex gap-2">
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { uploadLogo(e.target.files[0]); e.target.value = ''; }} />
              <Button type="button" size="sm" variant="secondary" loading={logoBusy} onClick={() => fileRef.current?.click()}><Upload className="h-3.5 w-3.5" /> {t(sf.logo ? 'sf.logo.change' : 'sf.logo.upload')}</Button>
              {sf.logo && <Button type="button" size="sm" variant="ghost" disabled={logoBusy} onClick={removeLogo}><Trash2 className="h-3.5 w-3.5" /> {t('common.delete')}</Button>}
            </div>
          </div>
        </div>

        <Input label={t('sf.form.name')} value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={80} error={errors.name} />
        <div>
          <label htmlFor="sf-handle" className="mb-1.5 block text-sm font-medium text-gray-700">{t('sf.form.slug')}</label>
          <div className={`flex overflow-hidden rounded-xl border bg-white focus-within:ring-4 ${errors.slug ? 'border-red-400 focus-within:ring-red-100' : 'border-gray-300 focus-within:border-brand focus-within:ring-brand/10'}`}>
            <span className="flex items-center whitespace-nowrap border-r border-gray-200 bg-gray-50 px-3 text-sm text-gray-500">{window.location.host}/s/</span>
            <input id="sf-handle" value={form.slug} onChange={(e) => set('slug', toHandle(e.target.value))} maxLength={60} className="min-w-0 flex-1 px-3 py-2.5 text-sm outline-none" />
          </div>
          {errors.slug ? <p className="mt-1.5 text-xs text-red-600">{errors.slug}</p>
            : <p className="mt-1.5 text-xs text-gray-500">{form.slug !== sf.slug ? t('sf.form.slugChange') : t('sf.form.slugHint')}</p>}
        </div>
        <Input label={t('sf.form.tagline')} value={form.tagline} onChange={(e) => set('tagline', e.target.value)} placeholder={t('sf.form.taglinePh')} maxLength={140} hint={t('sf.form.taglineHint')} />
        <AccentPicker value={form.accentColor} onChange={(v) => set('accentColor', v)} />
      </div>
      <SaveBar saving={saving} dirty={!same(form, initial)} />
    </form>
  );
}

// ——— Carousel: upload, caption, reorder, delete ———
export function CarouselSection({ sf, api, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const fileRef = useRef(null);
  const [progress, setProgress] = useState(null);
  const [drag, setDrag] = useState(false);
  const [editing, setEditing] = useState(null); // slide being captioned
  const [caption, setCaption] = useState({ title: '', subtitle: '' });
  const [busy, setBusy] = useState(false);
  const max = 10;

  const upload = async (files) => {
    const list = [...files].filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type));
    if (!list.length) return;
    if (sf.slides.length + list.length > max) { toast(t('sf.carousel.max', { max }), 'error'); return; }
    setProgress(0);
    try {
      onSaved((await api.uploadSlides(list, setProgress)).storefront);
      toast(t('sf.carousel.uploaded', { count: list.length }), 'success');
    } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setProgress(null); }
  };
  const run = async (fn) => {
    setBusy(true);
    try { onSaved((await fn()).storefront); } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setBusy(false); }
  };
  const move = (i, dir) => {
    const ids = sf.slides.map((s) => s._id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    run(() => api.reorderSlides(ids));
  };
  const openCaption = (s) => { setEditing(s._id); setCaption({ title: s.title || '', subtitle: s.subtitle || '' }); };
  const saveCaption = async () => {
    await run(() => api.updateSlide(editing, caption));
    setEditing(null);
  };

  return (
    <div>
      <SectionHeader title={t('sf.tabs2.carousel')} text={t('sf.carousel.text')}
        action={<span className="whitespace-nowrap rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-600">{sf.slides.length} / {max}</span>} />

      {/* Live hero preview */}
      {sf.slides[0] && (
        <div className="relative mb-6 aspect-[21/9] overflow-hidden rounded-2xl bg-gray-900">
          <img src={sf.slides[0].url} alt="" className="h-full w-full object-cover opacity-90" />
          <div className="absolute inset-0 bg-linear-to-b from-black/30 via-transparent to-black/70" />
          <div className="absolute bottom-4 left-5 right-5 text-white">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/70">{t('sf.carousel.previewLabel')}</p>
            <p className="font-display text-2xl font-semibold leading-tight sm:text-3xl">{sf.slides[0].title || sf.name}</p>
            {(sf.slides[0].subtitle || sf.tagline) && <p className="mt-1 line-clamp-1 text-sm text-white/85">{sf.slides[0].subtitle || sf.tagline}</p>}
          </div>
        </div>
      )}

      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition ${drag ? 'border-brand bg-brand-light' : 'border-gray-300'}`}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-light text-brand"><ImagePlus className="h-6 w-6" /></span>
        <p className="mt-3 text-sm font-semibold">{t('sf.carousel.drop')}</p>
        <p className="mt-1 text-xs text-gray-500">{t('sf.carousel.dropHint')}</p>
        <input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
        <Button type="button" variant="secondary" size="sm" className="mt-4" onClick={() => fileRef.current?.click()} loading={progress !== null} disabled={sf.slides.length >= max}>
          <Upload className="h-4 w-4" /> {progress !== null ? `${progress}%` : t('sf.carousel.choose')}
        </Button>
      </div>

      {sf.slides.length > 0 && (
        <ul className={`mt-6 grid gap-4 sm:grid-cols-2 ${busy ? 'opacity-60' : ''}`}>
          {sf.slides.map((s, i) => (
            <li key={s._id} className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
              <div className="relative aspect-[16/9] bg-gray-100">
                <img src={s.url} alt="" className="h-full w-full object-cover" />
                <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-bold text-white">{i === 0 ? t('sf.carousel.first') : `#${i + 1}`}</span>
                <div className="absolute right-2 top-2 flex gap-1">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0 || busy} aria-label={t('sf.carousel.moveLeft')} className="rounded-full bg-white/90 p-1.5 shadow disabled:opacity-40"><ArrowLeft className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === sf.slides.length - 1 || busy} aria-label={t('sf.carousel.moveRight')} className="rounded-full bg-white/90 p-1.5 shadow disabled:opacity-40"><ArrowRight className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => run(() => api.deleteSlide(s._id))} disabled={busy} aria-label={t('common.delete')} className="rounded-full bg-white/90 p-1.5 text-red-600 shadow"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
              {editing === s._id ? (
                <div className="space-y-3 p-3">
                  <Input value={caption.title} onChange={(e) => setCaption((c) => ({ ...c, title: e.target.value }))} placeholder={t('sf.carousel.titlePh')} maxLength={80} aria-label={t('sf.carousel.title')} />
                  <Input value={caption.subtitle} onChange={(e) => setCaption((c) => ({ ...c, subtitle: e.target.value }))} placeholder={t('sf.carousel.subtitlePh')} maxLength={160} aria-label={t('sf.carousel.subtitle')} />
                  <div className="flex justify-end gap-2">
                    <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
                    <Button type="button" size="sm" onClick={saveCaption} loading={busy}>{t('common.save')}</Button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => openCaption(s)} className="flex w-full items-start gap-2 p-3 text-left hover:bg-gray-50">
                  <Pencil className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400" />
                  <span className="min-w-0">
                    <span className={`block truncate text-sm ${s.title ? 'font-semibold' : 'text-gray-400'}`}>{s.title || t('sf.carousel.addCaption')}</span>
                    {s.subtitle && <span className="block truncate text-xs text-gray-500">{s.subtitle}</span>}
                  </span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ——— About ———
export function AboutSection({ sf, api, onSaved }) {
  const { t } = useTranslation();
  const initial = { about: sf.about || '', highlights: sf.highlights || [], establishedYear: sf.establishedYear || '', languages: sf.languages || [] };
  const [form, setForm] = useState(initial);
  const [hl, setHl] = useState('');
  const { save, saving, errors } = useSave(api, onSaved);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const addHl = () => {
    const v = hl.trim();
    if (!v || form.highlights.includes(v) || form.highlights.length >= 8) return;
    set('highlights', [...form.highlights, v]);
    setHl('');
  };
  const min = 60;

  return (
    <form onSubmit={(e) => { e.preventDefault(); save({ ...form, establishedYear: form.establishedYear ? Number(form.establishedYear) : null }); }}>
      <SectionHeader title={t('sf.tabs2.about')} text={t('sf.about.text')} />
      <div className="space-y-6">
        <Textarea label={t('sf.about.label')} value={form.about} onChange={(e) => set('about', e.target.value)} rows={9} maxLength={5000} placeholder={t('sf.about.ph')} error={errors.about}
          hint={form.about.length < min ? t('sf.about.min', { count: min - form.about.length }) : `${form.about.length}/5000`} />
        <div>
          <p className="mb-1.5 text-sm font-medium text-gray-700">{t('sf.about.highlights')}</p>
          <div className="flex gap-2">
            <input value={hl} onChange={(e) => setHl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addHl(); } }} maxLength={60}
              placeholder={t('sf.about.highlightPh')} className="min-w-0 flex-1 rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/10" />
            <Button type="button" variant="secondary" onClick={addHl} disabled={!hl.trim() || form.highlights.length >= 8}><Plus className="h-4 w-4" /> {t('sf.about.add')}</Button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {form.highlights.map((h) => (
              <span key={h} className="inline-flex items-center gap-1.5 rounded-full bg-brand-light py-1 pl-3 pr-1.5 text-sm font-medium text-brand">
                {h}<button type="button" onClick={() => set('highlights', form.highlights.filter((x) => x !== h))} aria-label={t('common.delete')} className="rounded-full p-0.5 hover:bg-white"><X className="h-3.5 w-3.5" /></button>
              </span>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-gray-500">{t('sf.about.highlightHint')}</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
          <Input label={t('sf.about.established')} inputMode="numeric" value={form.establishedYear} onChange={(e) => set('establishedYear', e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="2015" error={errors.establishedYear} />
          <div>
            <p className="mb-1.5 text-sm font-medium text-gray-700">{t('sf.about.languages')}</p>
            <div className="flex flex-wrap gap-2">
              {LANGS.map((l) => {
                const on = form.languages.includes(l);
                return (
                  <button key={l} type="button" aria-pressed={on} onClick={() => set('languages', on ? form.languages.filter((x) => x !== l) : [...form.languages, l])}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm transition ${on ? 'border-brand bg-brand-light font-semibold text-brand' : 'border-gray-200 text-gray-700 hover:border-gray-400'}`}>
                    {t(`languages.${l}`)}{on && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <SaveBar saving={saving} dirty={!same(form, initial)} />
    </form>
  );
}

// ——— Location, contact details & socials ———
export function ContactSection({ sf, api, onSaved }) {
  const { t } = useTranslation();
  const loc = sf.location || {};
  const c = sf.contact || {};
  const so = sf.socials || {};
  const initial = {
    location: { address: loc.address || '', city: loc.city || '', region: loc.region || '', postalCode: loc.postalCode || '' },
    contact: { phone: c.phone || '', whatsapp: c.whatsapp || '', email: c.email || '', website: c.website || '', hours: c.hours || '' },
    socials: { instagram: so.instagram || '', facebook: so.facebook || '', tiktok: so.tiktok || '', youtube: so.youtube || '' },
  };
  const [form, setForm] = useState(initial);
  const { save, saving, errors } = useSave(api, onSaved);
  const set = (group, k, v) => setForm((f) => ({ ...f, [group]: { ...f[group], [k]: v } }));
  const err = (k) => errors[k];

  return (
    <form onSubmit={(e) => { e.preventDefault(); save(form); }}>
      <SectionHeader title={t('sf.tabs2.contact')} text={t('sf.contactEdit.text')} />
      <div className="space-y-8">
        <fieldset>
          <legend className="mb-3 text-sm font-bold">{t('sf.contactEdit.location')}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input className="sm:col-span-2" label={t('sf.contactEdit.address')} value={form.location.address} onChange={(e) => set('location', 'address', e.target.value)} placeholder="Via Roma 12" error={err('location.address')} />
            <Input label={t('sf.form.city')} value={form.location.city} onChange={(e) => set('location', 'city', e.target.value)} error={err('location.city')} />
            <Input label={t('sf.contactEdit.postalCode')} value={form.location.postalCode} onChange={(e) => set('location', 'postalCode', e.target.value)} />
            <Select className="sm:col-span-2" label={t('sf.form.region')} value={form.location.region} onChange={(e) => set('location', 'region', e.target.value)} placeholder="—" options={REGIONS.map((r) => ({ value: r, label: r }))} />
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1 text-sm font-bold">{t('sf.contactEdit.details')}</legend>
          <p className="mb-3 text-xs text-gray-500">{t('sf.contactEdit.detailsHint')}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('sf.contact.phone')} type="tel" value={form.contact.phone} onChange={(e) => set('contact', 'phone', e.target.value)} placeholder="+39 070 123 4567" error={err('contact.phone')} />
            <Input label="WhatsApp" type="tel" value={form.contact.whatsapp} onChange={(e) => set('contact', 'whatsapp', e.target.value)} placeholder="+39 333 123 4567" error={err('contact.whatsapp')} />
            <Input label={t('sf.contact.email')} type="email" value={form.contact.email} onChange={(e) => set('contact', 'email', e.target.value)} placeholder="ciao@casasole.it" error={err('contact.email')} />
            <Input label={t('sf.contact.website')} value={form.contact.website} onChange={(e) => set('contact', 'website', e.target.value)} placeholder="https://" error={err('contact.website')} />
            <Input className="sm:col-span-2" label={t('sf.contact.hours')} value={form.contact.hours} onChange={(e) => set('contact', 'hours', e.target.value)} placeholder={t('sf.contactEdit.hoursPh')} maxLength={120} />
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-3 text-sm font-bold">{t('sf.contactEdit.socials')}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {SOCIALS.map(({ key, Icon, label }) => (
              <div key={key}>
                <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-gray-700"><Icon className="h-4 w-4" />{label}</label>
                <Input value={form.socials[key]} onChange={(e) => set('socials', key, e.target.value)} placeholder={`https://${key}.com/…`} error={err(`socials.${key}`)} aria-label={label} />
              </div>
            ))}
          </div>
        </fieldset>
      </div>
      <SaveBar saving={saving} dirty={!same(form, initial)} />
    </form>
  );
}

// ——— Properties listed in this storefront ———
export function PropertiesSection({ sf, others, reload }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [moving, setMoving] = useState(null);

  const move = async (p, storefrontId) => {
    setMoving(p.id);
    try {
      await propertyApi(p.id).update({ storefrontId });
      toast(t('sf.props.moved', { name: p.name }), 'success');
      await reload();
    } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setMoving(null); }
  };

  return (
    <div>
      <SectionHeader title={t('sf.tabs2.properties')} text={t('sf.props.text')}
        action={<Button as={Link} to={`/owner/properties/new?storefront=${sf.id}`} variant="accent" size="sm"><Plus className="h-4 w-4" /> {t('sf.props.add')}</Button>} />
      {sf.properties.length === 0 ? (
        <EmptyState icon={Building2} title={t('sf.props.empty')} text={t('sf.props.emptyText')}
          action={<Button as={Link} to={`/owner/properties/new?storefront=${sf.id}`} variant="accent"><Plus className="h-4 w-4" /> {t('sf.props.add')}</Button>} />
      ) : (
        <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200">
          {sf.properties.map((p) => (
            <li key={p.id} className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center ${moving === p.id ? 'opacity-50' : ''}`}>
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {p.cover ? <img src={p.cover} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                  : <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-gray-100"><Building2 className="h-5 w-5 text-gray-400" /></span>}
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    <span className="truncate">{p.name}</span>
                    {p.status === 'published' ? <Badge tone="green" dot>{t('property.status.published')}</Badge> : <Badge tone="amber" dot>{t('property.status.draft')}</Badge>}
                  </p>
                  <p className="text-xs text-gray-500">{[p.city, p.priceFrom ? `${t('sf.card.from')} ${formatMoney(p.priceFrom)}` : null].filter(Boolean).join(' · ') || '—'}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {others.length > 0 && (
                  <select value="" onChange={(e) => e.target.value && move(p, e.target.value)} disabled={moving === p.id} aria-label={t('sf.props.moveTo')}
                    className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 outline-none focus:border-brand">
                    <option value="">{t('sf.props.moveTo')}</option>
                    {others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                  </select>
                )}
                <Button as={Link} to={p.setupComplete ? `/owner/properties/${p.id}` : `/owner/properties/${p.id}/setup`} size="sm" variant="secondary"><Pencil className="h-3.5 w-3.5" /> {t('common.edit')}</Button>
                <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" title={t('property.preview')}><ExternalLink className="h-4 w-4" /></a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ——— Contact-form messages ———
export function MessagesSection({ sf, api, onUnreadChange }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState('all');
  const [open, setOpen] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    api.inquiries().then((d) => setItems(d.items)).catch((err) => { toast(getErrorMessage(err), 'error'); setItems([]); });
  }, [api, toast]);
  useEffect(() => { if (items) onUnreadChange(items.filter((i) => !i.read).length); }, [items, onUnreadChange]);

  const mark = async (inq, read) => {
    setItems((list) => list.map((i) => (i.id === inq.id ? { ...i, read } : i)));
    try { await api.markInquiry(inq.id, read); } catch (err) { toast(getErrorMessage(err), 'error'); }
  };
  const toggle = (inq) => {
    setOpen(open === inq.id ? null : inq.id);
    if (!inq.read) mark(inq, true);
  };
  const remove = async () => {
    try {
      await api.deleteInquiry(toDelete.id);
      setItems((list) => list.filter((i) => i.id !== toDelete.id));
      setToDelete(null);
    } catch (err) { toast(getErrorMessage(err), 'error'); }
  };

  const shown = (items || []).filter((i) => filter === 'all' || !i.read);
  const unread = (items || []).filter((i) => !i.read).length;

  return (
    <div>
      <SectionHeader title={t('sf.tabs2.messages')} text={t('sf.msg.text')}
        action={(
          <div className="flex gap-1 rounded-xl bg-gray-100 p-1 text-sm">
            {['all', 'unread'].map((f) => (
              <button key={f} type="button" onClick={() => setFilter(f)} className={`rounded-lg px-3 py-1.5 font-medium ${filter === f ? 'bg-white shadow-sm' : 'text-gray-600'}`}>
                {t(`sf.msg.${f}`)}{f === 'unread' && unread > 0 && ` (${unread})`}
              </button>
            ))}
          </div>
        )} />
      {!items ? <div className="h-40 animate-pulse rounded-2xl bg-gray-100" /> : shown.length === 0 ? (
        <EmptyState icon={Inbox} title={t(filter === 'unread' ? 'sf.msg.noUnread' : 'sf.msg.empty')} text={t('sf.msg.emptyText')} />
      ) : (
        <ul className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200">
          {shown.map((m) => (
            <li key={m.id} className={m.read ? 'bg-white' : 'bg-brand-light/40'}>
              <button type="button" onClick={() => toggle(m)} className="flex w-full items-start gap-3 p-4 text-left hover:bg-gray-50" aria-expanded={open === m.id}>
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${m.read ? 'bg-transparent' : 'bg-brand-accent'}`} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-3">
                    <span className={`truncate ${m.read ? 'font-medium' : 'font-bold'}`}>{m.name}</span>
                    <span className="shrink-0 text-xs text-gray-500">{formatDate(m.createdAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  </span>
                  <span className="block truncate text-xs text-gray-500">{m.email}{m.property && ` · ${m.property.name}`}</span>
                  {open !== m.id && <span className="mt-1 block truncate text-sm text-gray-600">{m.message}</span>}
                </span>
              </button>
              {open === m.id && (
                <div className="px-9 pb-5">
                  <div className="flex flex-wrap gap-2 text-xs">
                    {m.checkIn && <Badge><CalendarDays className="h-3 w-3" /> {formatDate(m.checkIn)} → {m.checkOut ? formatDate(m.checkOut) : '…'}</Badge>}
                    {m.guests && <Badge><Users className="h-3 w-3" /> {t('sf.explore.guestsN', { count: m.guests })}</Badge>}
                    {m.phone && <Badge><Phone className="h-3 w-3" /> {m.phone}</Badge>}
                    {m.property && <Badge tone="brand"><Store className="h-3 w-3" /> {m.property.name}</Badge>}
                  </div>
                  <p className="mt-3 whitespace-pre-line rounded-xl bg-white p-4 text-sm leading-relaxed text-gray-700 ring-1 ring-gray-100">{m.message}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button as="a" href={`mailto:${m.email}?subject=${encodeURIComponent(`${sf.name} — ${t('sf.msg.re')}`)}`} size="sm"><Reply className="h-3.5 w-3.5" /> {t('sf.msg.reply')}</Button>
                    {m.phone && <Button as="a" href={`tel:${m.phone}`} size="sm" variant="secondary"><Phone className="h-3.5 w-3.5" /> {t('sf.msg.call')}</Button>}
                    <Button size="sm" variant="secondary" onClick={() => mark(m, !m.read)}>{m.read ? <><Mail className="h-3.5 w-3.5" /> {t('sf.msg.markUnread')}</> : <><MailOpen className="h-3.5 w-3.5" /> {t('sf.msg.markRead')}</>}</Button>
                    <Button size="sm" variant="ghost" onClick={() => setToDelete(m)}><Trash2 className="h-3.5 w-3.5" /> {t('common.delete')}</Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} title={t('sf.msg.deleteTitle')} message={t('sf.msg.deleteText')} confirmLabel={t('common.delete')} />
    </div>
  );
}

