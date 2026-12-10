import Stripe from 'stripe';
import env from './env.js';
import ApiError from '../utils/ApiError.js';

// Single Stripe client, created on first use. Payments are disabled (503) until STRIPE_SECRET_KEY is set.
let client = null;

export const stripeEnabled = () => !!env.stripeSecretKey;
export const webhookEnabled = () => !!(env.stripeSecretKey && env.stripeWebhookSecret);

export function getStripe() {
  if (!stripeEnabled()) {
    throw new ApiError(503, 'Online payments are not configured yet. Please try again later.', { code: 'PAYMENTS_DISABLED' });
  }
  client ??= new Stripe(env.stripeSecretKey, {
    maxNetworkRetries: 2,
    appInfo: { name: 'Domia' },
    ...(env.stripeApiHost && { host: env.stripeApiHost }),
    ...(env.stripeApiPort && { port: Number(env.stripeApiPort) }),
    ...(env.stripeApiProtocol && { protocol: env.stripeApiProtocol }),
  });
  return client;
}

// Verifies the Stripe-Signature header against the raw request body. Throws on mismatch.
export function constructWebhookEvent(rawBody, signature) {
  return Stripe.webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
}

// Stripe ids may arrive expanded ({ id }) or as plain strings.
export const idOf = (v) => (v && typeof v === 'object' ? v.id : v) || null;

// Makes the Stripe-hosted Checkout look like Domia: brand colours, rounded shapes, a font close to
// Plus Jakarta Sans, and the visitor's language. Logo/icon need a public https URL (Stripe downloads it),
// so they are only sent when BRAND_LOGO_URL / BRAND_ICON_URL are set.
export function checkoutLook({ language } = {}) {
  const logo = process.env.BRAND_LOGO_URL;
  const icon = process.env.BRAND_ICON_URL;
  return {
    locale: language === 'it' ? 'it' : language === 'en' ? 'en' : 'auto',
    branding_settings: {
      display_name: 'Domia',
      background_color: '#faf7f2', // sand
      button_color: '#e36414', // terracotta accent (same as "Reserve")
      border_style: 'rounded',
      font_family: 'be_vietnam_pro',
      ...(logo && { logo: { type: 'url', url: logo } }),
      ...(icon && { icon: { type: 'url', url: icon } }),
    },
  };
}
