import i18n from '../i18n';

const locale = () => (i18n.resolvedLanguage === 'it' ? 'it-IT' : 'en-GB');

// amount in cents
export function formatMoney(cents, currency = 'eur', { decimals } = {}) {
  const value = (cents || 0) / 100;
  const digits = decimals ?? (Number.isInteger(value) ? 0 : 2);
  return new Intl.NumberFormat(locale(), {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatDate(date, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!date) return '';
  return new Intl.DateTimeFormat(locale(), opts).format(new Date(date));
}

// Calendar day "YYYY-MM-DD" (no time zone shift: always the same day everywhere)
export function formatDay(iso, opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return '';
  return new Intl.DateTimeFormat(locale(), { ...opts, timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
}

export const nightsBetween = (a, b) => (a && b ? Math.max(0, Math.round((new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / 86_400_000)) : 0);

export function addDaysIso(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Today as YYYY-MM-DD in the visitor's own time zone
export const todayIso = () => new Intl.DateTimeFormat('en-CA').format(new Date());

// Unsplash helper — sized, compressed images
export const img = (id, w = 800) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;
