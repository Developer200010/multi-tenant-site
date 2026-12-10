import { parsePhoneNumberFromString, isSupportedCountry, getCountries, getCountryCallingCode, validatePhoneNumberLength } from 'libphonenumber-js/max';

// Client-side rules mirror the server (server/src/modules/auth/auth.schemas.js).
// Each validator returns an i18n key under "validation." (or '' when valid).
const NAME_RX = /^[\p{L}\p{M}][\p{L}\p{M}' ’.-]*$/u;
// Practical RFC-5322 subset: local@domain.tld, no spaces, TLD ≥ 2 letters
const EMAIL_RX = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;

export function validateName(value) {
  const v = value.trim();
  if (!v) return 'required';
  if (v.length < 2) return 'nameShort';
  if (v.length > 60) return 'nameLong';
  if (!NAME_RX.test(v)) return 'nameLetters';
  return '';
}

export function validateEmail(value) {
  const v = value.trim();
  if (!v) return 'required';
  if (v.length > 254 || !EMAIL_RX.test(v) || v.includes('..')) return 'email';
  return '';
}

export function validatePassword(value) {
  if (!value) return 'required';
  if (value.length < 8) return 'passwordShort';
  if (value.length > 128) return 'passwordLong';
  if (!/[A-Za-z]/.test(value)) return 'passwordLetter';
  if (!/[0-9]/.test(value)) return 'passwordNumber';
  return '';
}

export function validatePropertyName(value) {
  const v = value.trim();
  if (!v) return 'propertyRequired';
  if (v.length < 2) return 'propertyShort';
  if (v.length > 120) return 'propertyLong';
  if (!/\p{L}/u.test(v)) return 'propertyLetters';
  return '';
}

// phone = { country: 'IT', number: '333 123 4567' } → '' | 'phoneRequired' | 'phoneTooShort' | 'phoneTooLong' | 'phoneInvalid'
export function validatePhone({ country, number } = {}, { required = true } = {}) {
  const digits = (number || '').replace(/\D/g, '');
  if (!digits) return required ? 'phoneRequired' : '';
  if (!country || !isSupportedCountry(country)) return 'phoneCountry';
  const len = validatePhoneNumberLength(number, country);
  if (len === 'TOO_SHORT' || len === 'NOT_A_NUMBER') return 'phoneTooShort';
  if (len === 'TOO_LONG') return 'phoneTooLong';
  const parsed = parsePhoneNumberFromString(number, country);
  if (!parsed || !parsed.isValid() || parsed.countryCallingCode !== getCountryCallingCode(country)) return 'phoneInvalid';
  return '';
}

export function toE164({ country, number } = {}) {
  const parsed = number && country ? parsePhoneNumberFromString(number, country) : null;
  return parsed?.isValid() ? parsed.number : '';
}

// '+393331234567' → { country: 'IT', number: '333 123 4567' } (for editing stored numbers)
export function fromE164(e164, fallbackCountry = 'IT') {
  const parsed = e164 ? parsePhoneNumberFromString(e164) : null;
  if (!parsed) return { country: fallbackCountry, number: e164 || '' };
  return { country: parsed.country || fallbackCountry, number: parsed.formatNational() };
}

export function formatPhone(e164) {
  const parsed = e164 ? parsePhoneNumberFromString(e164) : null;
  return parsed?.isValid() ? parsed.formatInternational() : e164 || '';
}

// Default country for the phone picker: Italy for Italian UI, otherwise the browser's region.
export function defaultPhoneCountry(language) {
  if (language === 'it') return 'IT';
  const region = (navigator.language || '').split('-')[1]?.toUpperCase();
  return region && getCountries().includes(region) ? region : 'IT';
}
