import { parsePhoneNumberFromString, isSupportedCountry, getCountryCallingCode } from 'libphonenumber-js/max';

// Returns the E.164 form (e.g. +393331234567) if `phone` is a valid number for `country`, otherwise null.
// Uses the full ("max") metadata so length AND number ranges are checked per country (IN = 10 digits, IT = 6–11, …).
export function normalizePhone(phone, country) {
  if (!phone || !country || !isSupportedCountry(country)) return null;
  const parsed = parsePhoneNumberFromString(String(phone), country);
  if (!parsed || !parsed.isValid()) return null;
  // A "+.." number typed under the wrong country is rejected
  if (parsed.countryCallingCode !== getCountryCallingCode(country)) return null;
  return parsed.number;
}

// Zod refinement helper: validates { phone, phoneCountry } together and normalises phone to E.164.
// required=false lets the pair be omitted (both empty) e.g. on profile updates.
export function refinePhone(data, ctx, { required = true } = {}) {
  const empty = !data.phone;
  if (empty) {
    if (required) ctx.addIssue({ code: 'custom', path: ['phone'], message: 'Enter your phone number' });
    return;
  }
  if (!data.phoneCountry || !isSupportedCountry(data.phoneCountry)) {
    ctx.addIssue({ code: 'custom', path: ['phoneCountry'], message: 'Select a country' });
    return;
  }
  const e164 = normalizePhone(data.phone, data.phoneCountry);
  if (!e164) ctx.addIssue({ code: 'custom', path: ['phone'], message: `Enter a valid phone number for ${data.phoneCountry}` });
  else data.phone = e164;
}
