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

// Unsplash helper — sized, compressed images
export const img = (id, w = 800) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;
