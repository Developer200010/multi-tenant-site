import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Phone, Mail, Globe, MapPin, Clock, Send, CheckCircle2, Navigation } from 'lucide-react';
import { publicApi } from '../../../services/catalog';
import { getErrorMessage, getFieldErrors } from '../../../services/api';
import { WhatsappIcon, SOCIALS, whatsappLink } from './SocialIcons';

const today = () => new Date().toISOString().slice(0, 10);

function ContactCard({ icon: Icon, label, value, href, external }) {
  const inner = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-light text-brand"><Icon className="h-5 w-5" /></span>
      <span className="min-w-0">
        <span className="block text-xs font-medium uppercase tracking-wide text-gray-500">{label}</span>
        <span className="block truncate font-semibold text-ink">{value}</span>
      </span>
    </>
  );
  const cls = 'flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 transition';
  return href
    ? <a href={href} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined} className={`${cls} hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-card`}>{inner}</a>
    : <div className={cls}>{inner}</div>;
}

const field = (err) => `w-full rounded-xl border bg-white px-3.5 py-3 text-sm outline-none transition focus:ring-4 ${err ? 'border-red-400 focus:ring-red-100' : 'border-gray-300 focus:border-brand focus:ring-brand/10'}`;

function InquiryForm({ slug, properties }) {
  const { t } = useTranslation();
  const blank = { name: '', email: '', phone: '', propertySlug: '', checkIn: '', checkOut: '', guests: '', message: '', website: '' };
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setStatus('sending');
    setErrors({});
    setError('');
    try {
      await publicApi.sendInquiry(slug, { ...form, guests: form.guests ? Number(form.guests) : '' });
      setStatus('sent');
      setForm(blank);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
      setStatus('error');
    }
  };

  if (status === 'sent') {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-3xl bg-white p-10 text-center shadow-card">
        <CheckCircle2 className="h-14 w-14 text-green-600" />
        <h3 className="mt-4 text-xl font-semibold">{t('sf.contact.sentTitle')}</h3>
        <p className="mt-2 max-w-sm text-sm text-gray-600">{t('sf.contact.sentText')}</p>
        <button type="button" onClick={() => setStatus('idle')} className="mt-6 text-sm font-semibold text-brand underline">{t('sf.contact.another')}</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-3xl bg-white p-6 shadow-card sm:p-8">
      <h3 className="text-xl font-semibold">{t('sf.contact.formTitle')}</h3>
      <p className="mt-1 text-sm text-gray-500">{t('sf.contact.formText')}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium text-gray-700">{t('sf.contact.name')} *
          <input value={form.name} onChange={set('name')} autoComplete="name" className={`mt-1.5 ${field(errors.name)}`} />
          {errors.name && <span className="mt-1 block text-xs text-red-600">{errors.name}</span>}
        </label>
        <label className="text-sm font-medium text-gray-700">{t('sf.contact.email')} *
          <input type="email" value={form.email} onChange={set('email')} autoComplete="email" className={`mt-1.5 ${field(errors.email)}`} />
          {errors.email && <span className="mt-1 block text-xs text-red-600">{errors.email}</span>}
        </label>
        <label className="text-sm font-medium text-gray-700">{t('sf.contact.phone')}
          <input type="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" className={`mt-1.5 ${field(errors.phone)}`} />
          {errors.phone && <span className="mt-1 block text-xs text-red-600">{errors.phone}</span>}
        </label>
        <label className="text-sm font-medium text-gray-700">{t('sf.contact.property')}
          <select value={form.propertySlug} onChange={set('propertySlug')} className={`mt-1.5 ${field()}`}>
            <option value="">{t('sf.contact.anyProperty')}</option>
            {properties.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-3 gap-3 sm:col-span-2">
          <label className="text-sm font-medium text-gray-700">{t('sf.contact.checkIn')}
            <input type="date" min={today()} value={form.checkIn} onChange={set('checkIn')} className={`mt-1.5 ${field()}`} />
          </label>
          <label className="text-sm font-medium text-gray-700">{t('sf.contact.checkOut')}
            <input type="date" min={form.checkIn || today()} value={form.checkOut} onChange={set('checkOut')} className={`mt-1.5 ${field()}`} />
          </label>
          <label className="text-sm font-medium text-gray-700">{t('sf.contact.guests')}
            <input inputMode="numeric" value={form.guests} onChange={(e) => setForm((f) => ({ ...f, guests: e.target.value.replace(/\D/g, '').slice(0, 2) }))} className={`mt-1.5 ${field()}`} />
          </label>
        </div>
        <label className="text-sm font-medium text-gray-700 sm:col-span-2">{t('sf.contact.message')} *
          <textarea rows={5} value={form.message} onChange={set('message')} maxLength={2000} placeholder={t('sf.contact.messagePh')} className={`mt-1.5 resize-y ${field(errors.message)}`} />
          {errors.message && <span className="mt-1 block text-xs text-red-600">{errors.message}</span>}
        </label>
        {/* Honeypot: hidden from people, bots fill it in */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} className="hidden" aria-hidden="true" />
      </div>
      {status === 'error' && !Object.keys(errors).length && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-gray-500">{t('sf.contact.privacy')}</p>
        <button type="submit" disabled={status === 'sending'}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark disabled:opacity-60">
          <Send className="h-4 w-4" /> {status === 'sending' ? t('sf.contact.sending') : t('sf.contact.send')}
        </button>
      </div>
    </form>
  );
}

export default function ContactSection({ sf, properties, preview }) {
  const { t } = useTranslation();
  const c = sf.contact || {};
  const loc = sf.location || {};
  const address = [loc.address, [loc.postalCode, loc.city].filter(Boolean).join(' '), loc.region].filter(Boolean).join(', ');
  const socials = SOCIALS.filter((s) => sf.socials?.[s.key]);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr]">
      <div className="space-y-3">
        {c.phone && <ContactCard icon={Phone} label={t('sf.contact.call')} value={c.phone} href={`tel:${c.phone.replace(/\s/g, '')}`} />}
        {c.whatsapp && <ContactCard icon={WhatsappIcon} label="WhatsApp" value={c.whatsapp} href={whatsappLink(c.whatsapp, t('sf.contact.waText', { name: sf.name }))} external />}
        {c.email && <ContactCard icon={Mail} label={t('sf.contact.emailUs')} value={c.email} href={`mailto:${c.email}`} />}
        {c.website && <ContactCard icon={Globe} label={t('sf.contact.website')} value={c.website.replace(/^https?:\/\//, '')} href={c.website} external />}
        {c.hours && <ContactCard icon={Clock} label={t('sf.contact.hours')} value={c.hours} />}
        {address && (
          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
            <div className="flex items-start gap-4 p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-light text-brand"><MapPin className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <span className="block text-xs font-medium uppercase tracking-wide text-gray-500">{t('sf.contact.address')}</span>
                <span className="block font-semibold">{address}</span>
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"><Navigation className="h-3.5 w-3.5" /> {t('sf.contact.directions')}</a>
              </div>
            </div>
            <iframe title={t('sf.contact.map')} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
              src={`https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`} className="h-56 w-full border-0" />
          </div>
        )}
        {socials.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-2">
            {socials.map(({ key, Icon, label }) => (
              <a key={key} href={sf.socials[key]} target="_blank" rel="noreferrer" aria-label={label}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 transition hover:border-brand hover:text-brand">
                <Icon />
              </a>
            ))}
          </div>
        )}
      </div>
      {preview
        ? <div className="flex items-center justify-center rounded-3xl border-2 border-dashed border-gray-200 p-10 text-center text-sm text-gray-500">{t('sf.contact.previewDisabled')}</div>
        : <InquiryForm slug={sf.slug} properties={properties} />}
    </div>
  );
}
