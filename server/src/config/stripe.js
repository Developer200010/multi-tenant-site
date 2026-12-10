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
