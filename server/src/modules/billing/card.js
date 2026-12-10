// Card helpers for the MOCK checkout. No card data is stored except brand + last 4.

export function luhnValid(number) {
  let sum = 0;
  let double = false;
  for (let i = number.length - 1; i >= 0; i -= 1) {
    let digit = Number(number[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return number.length >= 12 && sum % 10 === 0;
}

export function cardBrand(number) {
  if (/^4/.test(number)) return 'visa';
  if (/^(5[1-5]|2[2-7])/.test(number)) return 'mastercard';
  if (/^3[47]/.test(number)) return 'amex';
  return 'card';
}

// Stripe-style test numbers so declines can be tested.
const TEST_DECLINES = {
  '4000000000000002': 'card_declined',
  '4000000000009995': 'insufficient_funds',
  '4000000000000069': 'expired_card',
};

export function mockCharge({ number, expMonth, expYear }) {
  const now = new Date();
  const expired = expYear < now.getFullYear() || (expYear === now.getFullYear() && expMonth < now.getMonth() + 1);
  if (expired) return { ok: false, reason: 'expired_card' };
  if (TEST_DECLINES[number]) return { ok: false, reason: TEST_DECLINES[number] };
  return { ok: true };
}
