import Tenant from '../../models/Tenant.js';
import User from '../../models/User.js';
import Plan from '../../models/Plan.js';
import SubscriptionPayment from '../../models/SubscriptionPayment.js';
import ApiError from '../../utils/ApiError.js';
import logger from '../../utils/logger.js';
import env from '../../config/env.js';
import { CURRENCY } from '../../config/plans.js';
import { getStripe, stripeEnabled, idOf, checkoutLook } from '../../config/stripe.js';
import * as plans from './plans.service.js';

// B2B subscriptions with Stripe Billing.
// The browser is never trusted: subscription state changes only from Stripe objects fetched/received
// server-side (signed webhooks, or a server-side retrieve of the Checkout Session after redirect).

const LIVE = ['active', 'past_due'];
const INTERVAL_TO_CYCLE = { month: 'monthly', year: 'yearly' };
const CYCLE_TO_INTERVAL = { monthly: 'month', yearly: 'year' };

export async function catalogue() {
  return { currency: CURRENCY, stripeEnabled: stripeEnabled(), plans: await plans.listActive() };
}

// ——— Stripe objects we create on demand ———
async function ensureCustomer(tenant) {
  const stripe = getStripe();
  if (tenant.stripeCustomerId) return tenant.stripeCustomerId;
  const owner = await User.findOne({ tenantId: tenant._id, role: 'owner' }).lean();
  const customer = await stripe.customers.create({
    name: tenant.name,
    email: owner?.email,
    metadata: { tenantId: String(tenant._id) },
  }, { idempotencyKey: `customer-${tenant._id}` });
  tenant.stripeCustomerId = customer.id;
  await Tenant.updateOne({ _id: tenant._id }, { stripeCustomerId: customer.id });
  return customer.id;
}

// Stripe prices are immutable: when the admin changes a plan's price, a new Stripe price is created
// for new checkouts. Existing subscribers stay on their price until their plan is changed.
export async function ensurePrice(plan, cycle) {
  const stripe = getStripe();
  const amount = plans.priceFor(plan, cycle);
  if (amount === null) throw ApiError.badRequest(`The ${plan.name} plan is not offered with ${cycle} billing`);
  if (!plan.stripe?.productId) {
    const product = await stripe.products.create({
      name: `Domia ${plan.name}`,
      metadata: { planId: String(plan._id), planCode: plan.code },
    }, { idempotencyKey: `product-${plan._id}` });
    plan.set('stripe.productId', product.id);
    await plan.save();
  }
  const current = plan.stripe?.prices?.[cycle];
  if (current?.id && current.amount === amount) return current.id;
  const price = await stripe.prices.create({
    product: plan.stripe.productId,
    currency: plan.currency || CURRENCY,
    unit_amount: amount,
    recurring: { interval: CYCLE_TO_INTERVAL[cycle] },
    metadata: { planCode: plan.code, cycle },
  }, { idempotencyKey: `price-${plan._id}-${cycle}-${amount}` });
  if (current?.id) await stripe.prices.update(current.id, { active: false }).catch(() => {});
  plan.set(`stripe.prices.${cycle}`, { id: price.id, amount });
  await plan.save();
  return price.id;
}

// ——— Checkout ———
export async function startCheckout(tenantId, { plan: planCode, billingCycle }) {
  const stripe = getStripe();
  const tenant = await Tenant.findById(tenantId);
  if (!tenant) throw ApiError.notFound('Account not found');
  if (['suspended', 'rejected'].includes(tenant.status)) {
    throw ApiError.forbidden('This account cannot purchase a plan. Please contact support.');
  }
  // One subscription per owner: existing subscribers change plan instead of buying a second one.
  if (tenant.subscription?.stripeSubscriptionId && LIVE.includes(tenant.subscription.status)) {
    throw ApiError.conflict('You already have an active subscription. Change your plan from Plan & billing.', { code: 'ALREADY_SUBSCRIBED' });
  }
  const plan = await plans.requireByCode(planCode, { activeOnly: true });
  await plans.assertFitsPlan(tenant._id, plan);
  const priceId = await ensurePrice(plan, billingCycle);
  const customer = await ensureCustomer(tenant);

  // Reuse the open session for the same choice; expire any other one so only one can be paid.
  const pending = tenant.pendingCheckout;
  if (pending?.sessionId && pending.expiresAt > new Date()) {
    if (pending.plan === plan.code && pending.billingCycle === billingCycle && pending.url) return { url: pending.url, sessionId: pending.sessionId };
    await stripe.checkout.sessions.expire(pending.sessionId).catch(() => {});
  }

  const metadata = { kind: 'subscription', tenantId: String(tenant._id), planCode: plan.code, cycle: billingCycle };
  const owner = await User.findOne({ tenantId: tenant._id, role: 'owner' }).select('language').lean();
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    ...checkoutLook({ language: owner?.language }),
    allowed_payment_method_types: ['card'],
    custom_text: {
      submit: { message: owner?.language === 'it'
        ? `Piano ${plan.name} di Domia. Si rinnova automaticamente; puoi disdire in qualsiasi momento da Piano e fatturazione.`
        : `Domia ${plan.name} plan. Renews automatically; cancel any time from Plan & billing.` },
    },
    customer,
    client_reference_id: String(tenant._id),
    line_items: [{ price: priceId, quantity: 1 }],
    metadata,
    subscription_data: { metadata },
    allow_promotion_codes: true,
    success_url: `${env.clientUrl}/onboarding/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.clientUrl}/onboarding/checkout?plan=${encodeURIComponent(plan.code)}&cycle=${billingCycle}&canceled=1`,
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60, // 1 hour
  });
  tenant.pendingCheckout = {
    sessionId: session.id, url: session.url, plan: plan.code, billingCycle, expiresAt: new Date(session.expires_at * 1000),
  };
  await tenant.save();
  return { url: session.url, sessionId: session.id };
}

// Called by the return page. Reads the session from Stripe (never from the browser) and applies it.
export async function syncCheckoutSession(tenantId, sessionId) {
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['subscription'] });
  if (session.metadata?.tenantId !== String(tenantId) || session.mode !== 'subscription') {
    throw ApiError.notFound('Checkout session not found');
  }
  if (session.status === 'complete' && session.subscription) {
    const sub = typeof session.subscription === 'object' ? session.subscription : await stripe.subscriptions.retrieve(session.subscription);
    await applySubscription(sub);
  }
  const tenant = await Tenant.findById(tenantId);
  return { tenant, checkoutStatus: session.status, paymentStatus: session.payment_status };
}

// ——— Syncing from Stripe ———
function stripeToLocalStatus(stripeStatus, previous) {
  switch (stripeStatus) {
    case 'active':
    case 'trialing': return 'active';
    case 'past_due': return 'past_due';
    case 'incomplete': return previous === 'active' || previous === 'past_due' ? previous : 'none';
    default: return 'canceled'; // canceled, unpaid, incomplete_expired, paused
  }
}

async function planForPrice(price, metadataCode) {
  const priceId = idOf(price);
  const byPrice = priceId ? await Plan.findOne({ $or: [{ 'stripe.prices.monthly.id': priceId }, { 'stripe.prices.yearly.id': priceId }] }) : null;
  return byPrice || (metadataCode ? Plan.findOne({ code: metadataCode }) : null);
}

async function tenantForStripe({ metadata, customer, subscriptionId }) {
  if (metadata?.tenantId && /^[a-f\d]{24}$/i.test(metadata.tenantId)) {
    const t = await Tenant.findById(metadata.tenantId);
    if (t) return t;
  }
  if (subscriptionId) {
    const t = await Tenant.findOne({ 'subscription.stripeSubscriptionId': subscriptionId });
    if (t) return t;
  }
  const customerId = idOf(customer);
  return customerId ? Tenant.findOne({ stripeCustomerId: customerId }) : null;
}

const toDate = (s) => (s ? new Date(s * 1000) : null);

// Mirrors a Stripe subscription onto the tenant. Idempotent: safe to call for every event.
export async function applySubscription(sub) {
  const tenant = await tenantForStripe({ metadata: sub.metadata, customer: sub.customer, subscriptionId: sub.id });
  if (!tenant) {
    logger.warn(`Stripe subscription ${sub.id}: no matching tenant`);
    return null;
  }
  const current = tenant.subscription || {};
  const localStatus = stripeToLocalStatus(sub.status, current.status);

  // A different subscription is already live: this one is a duplicate purchase — cancel and refund it.
  if (current.stripeSubscriptionId && current.stripeSubscriptionId !== sub.id && LIVE.includes(current.status)
    && ['active', 'trialing', 'past_due'].includes(sub.status)) {
    logger.warn(`Duplicate subscription ${sub.id} for tenant ${tenant._id} — cancelling it`);
    await cancelAndRefundDuplicate(sub);
    return tenant;
  }
  // Events about an old/ended subscription never override the plan the owner has now
  // (another Stripe subscription, or a complimentary plan granted by the admin).
  if (current.stripeSubscriptionId !== sub.id && !['active', 'trialing', 'past_due'].includes(sub.status)
    && (current.stripeSubscriptionId || LIVE.includes(current.status))) {
    return tenant;
  }

  const item = sub.items?.data?.[0];
  const price = item?.price;
  const plan = await planForPrice(price, sub.metadata?.planCode);
  const now = new Date();
  tenant.subscription = {
    plan: plan?.code || current.plan,
    planName: plan?.name || current.planName,
    billingCycle: INTERVAL_TO_CYCLE[price?.recurring?.interval] || current.billingCycle,
    status: localStatus,
    currentPeriodStart: toDate(item?.current_period_start ?? sub.current_period_start) || current.currentPeriodStart,
    currentPeriodEnd: toDate(item?.current_period_end ?? sub.current_period_end) || current.currentPeriodEnd,
    cancelAtPeriodEnd: !!(sub.cancel_at_period_end || sub.cancel_at),
    canceledAt: toDate(sub.canceled_at) || (localStatus === 'canceled' ? current.canceledAt || now : null),
    complimentary: false,
    stripeSubscriptionId: sub.id,
    stripePriceId: idOf(price),
    stripeStatus: sub.status,
  };
  if (!tenant.stripeCustomerId) tenant.stripeCustomerId = idOf(sub.customer);
  if (LIVE.includes(localStatus)) {
    tenant.pendingCheckout = undefined;
    // First successful payment submits the application for review
    if (tenant.status === 'pending_payment') {
      tenant.status = 'pending_review';
      tenant.review = { ...(tenant.review?.toObject?.() || {}), submittedAt: now };
    }
  }
  await tenant.save();
  return tenant;
}

async function cancelAndRefundDuplicate(sub) {
  const stripe = getStripe();
  await stripe.subscriptions.cancel(sub.id).catch((err) => logger.error('Cancel duplicate failed:', err.message));
  const invoiceId = idOf(sub.latest_invoice);
  if (!invoiceId) return;
  const pi = await paymentIntentForInvoice(invoiceId);
  if (pi) await stripe.refunds.create({ payment_intent: pi }, { idempotencyKey: `dup-refund-${sub.id}` }).catch((err) => logger.error('Refund duplicate failed:', err.message));
}

export async function paymentIntentForInvoice(invoiceId) {
  try {
    const inv = await getStripe().invoices.retrieve(invoiceId, { expand: ['payments'] });
    const fromPayments = inv.payments?.data?.find((p) => p.payment?.payment_intent)?.payment?.payment_intent;
    return idOf(fromPayments) || idOf(inv.payment_intent) || null;
  } catch (err) {
    logger.warn(`Could not read invoice ${invoiceId}:`, err.message);
    return null;
  }
}

async function cardForPaymentIntent(piId) {
  if (!piId) return {};
  try {
    const pi = await getStripe().paymentIntents.retrieve(piId, { expand: ['payment_method'] });
    const card = pi.payment_method?.card;
    return {
      chargeId: idOf(pi.latest_charge),
      card: card ? { brand: card.brand, last4: card.last4, expMonth: card.exp_month, expYear: card.exp_year } : undefined,
    };
  } catch {
    return {};
  }
}

const invoiceSubscriptionId = (inv) => idOf(inv.parent?.subscription_details?.subscription) || idOf(inv.subscription);

// invoice.paid / invoice.payment_failed → one payment row per invoice (updated on retries).
export async function recordInvoice(inv, outcome) {
  const subscriptionId = invoiceSubscriptionId(inv);
  if (!subscriptionId) return null; // not a subscription invoice
  const amount = outcome === 'succeeded' ? inv.amount_paid : inv.amount_due;
  if (!amount) return null; // €0 invoices (e.g. proration credits) are not payments
  const tenant = await tenantForStripe({ metadata: inv.parent?.subscription_details?.metadata, customer: inv.customer, subscriptionId });
  if (!tenant) return null;

  const line = inv.lines?.data?.[0];
  const linePrice = line?.pricing?.price_details?.price || line?.price;
  const plan = await planForPrice(linePrice, inv.parent?.subscription_details?.metadata?.planCode);
  const piId = await paymentIntentForInvoice(inv.id);
  const { card, chargeId } = await cardForPaymentIntent(piId);
  const existing = await SubscriptionPayment.findOne({ 'stripe.invoiceId': inv.id });
  if (existing?.status === 'refunded') return existing;

  const doc = {
    tenantId: tenant._id,
    userId: tenant.ownerId,
    plan: plan?.code || tenant.subscription?.plan || 'unknown',
    planName: plan?.name || tenant.subscription?.planName,
    billingCycle: INTERVAL_TO_CYCLE[(linePrice && typeof linePrice === 'object' ? linePrice.recurring?.interval : null)] || tenant.subscription?.billingCycle || 'monthly',
    amount,
    currency: inv.currency || CURRENCY,
    status: outcome,
    failureReason: outcome === 'failed' ? (inv.last_finalization_error?.code || 'payment_failed') : undefined,
    ...(card && { card }),
    provider: 'stripe',
    reference: inv.number || inv.id,
    billingReason: inv.billing_reason,
    periodStart: toDate(line?.period?.start),
    periodEnd: toDate(line?.period?.end),
    stripe: { invoiceId: inv.id, paymentIntentId: piId, chargeId, subscriptionId, hostedInvoiceUrl: inv.hosted_invoice_url },
  };
  try {
    return await SubscriptionPayment.findOneAndUpdate({ 'stripe.invoiceId': inv.id }, doc, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
  } catch (err) {
    if (err.code === 11000) return SubscriptionPayment.findOneAndUpdate({ 'stripe.invoiceId': inv.id }, doc, { returnDocument: 'after' });
    throw err;
  }
}

// charge.refunded → mark the subscription payment refunded
export async function recordSubscriptionRefund(charge) {
  const piId = idOf(charge.payment_intent);
  if (!piId) return null;
  const payment = await SubscriptionPayment.findOne({ 'stripe.paymentIntentId': piId });
  if (!payment) return null;
  payment.refundedAmount = charge.amount_refunded;
  if (charge.amount_refunded >= payment.amount) payment.status = 'refunded';
  payment.refundedAt = new Date();
  await payment.save();
  return payment;
}

export async function handleCheckoutExpired(session) {
  await Tenant.updateOne({ 'pendingCheckout.sessionId': session.id }, { $unset: { pendingCheckout: 1 } });
}

// ——— Owner self-service ———
async function liveStripeSubscription(tenant) {
  const subId = tenant.subscription?.stripeSubscriptionId;
  if (!subId || !LIVE.includes(tenant.subscription.status)) return null;
  return getStripe().subscriptions.retrieve(subId);
}

// Upgrade / downgrade / switch cycle. Prorated and charged immediately; the change only applies if
// the payment succeeds (pending_if_incomplete), so the plan and payment can't drift apart.
export async function changePlan(tenantId, { plan: planCode, billingCycle }, { activeOnly = true } = {}) {
  const stripe = getStripe();
  const tenant = await Tenant.findById(tenantId);
  if (!tenant) throw ApiError.notFound('Account not found');
  const sub = await liveStripeSubscription(tenant);
  if (!sub) throw ApiError.conflict('There is no active paid subscription to change. Choose a plan to subscribe.', { code: 'NO_SUBSCRIPTION' });
  const plan = await plans.requireByCode(planCode, { activeOnly });
  if (plan.code === tenant.subscription.plan && billingCycle === tenant.subscription.billingCycle) {
    throw ApiError.badRequest('You are already on this plan');
  }
  await plans.assertFitsPlan(tenant._id, plan);
  const priceId = await ensurePrice(plan, billingCycle);
  const item = sub.items.data[0];
  const updated = await stripe.subscriptions.update(sub.id, {
    items: [{ id: item.id, price: priceId }],
    proration_behavior: 'always_invoice',
    payment_behavior: 'pending_if_incomplete',
  });
  if (updated.pending_update) {
    throw new ApiError(402, 'The payment for the new plan did not go through. Update your card and try again.', { code: 'PAYMENT_REQUIRED' });
  }
  const withMeta = await stripe.subscriptions.update(sub.id, {
    metadata: { ...sub.metadata, planCode: plan.code, cycle: billingCycle },
    ...(updated.cancel_at_period_end && { cancel_at_period_end: false }),
  });
  return applySubscription(withMeta);
}

export async function setCancelAtPeriodEnd(tenantId, cancel) {
  const tenant = await Tenant.findById(tenantId);
  if (!tenant) throw ApiError.notFound('Account not found');
  const sub = await liveStripeSubscription(tenant);
  if (!sub) throw ApiError.conflict('There is no active paid subscription', { code: 'NO_SUBSCRIPTION' });
  const updated = await getStripe().subscriptions.update(sub.id, { cancel_at_period_end: cancel });
  return applySubscription(updated);
}

// Ends the Stripe subscription now (admin action / rejected application). Optionally prorates a credit.
export async function cancelNow(tenant, { prorate = false } = {}) {
  const subId = tenant.subscription?.stripeSubscriptionId;
  if (!subId || !stripeEnabled()) return tenant;
  try {
    const canceled = await getStripe().subscriptions.cancel(subId, { prorate });
    return (await applySubscription(canceled)) || tenant;
  } catch (err) {
    if (err?.code === 'resource_missing' || /canceled subscription/i.test(err?.message || '')) return tenant;
    throw err;
  }
}

export async function portalSession(tenantId) {
  const tenant = await Tenant.findById(tenantId);
  if (!tenant?.stripeCustomerId) throw ApiError.badRequest('No billing account yet — subscribe to a plan first');
  const session = await getStripe().billingPortal.sessions.create({
    customer: tenant.stripeCustomerId,
    return_url: `${env.clientUrl}/owner/billing`,
  });
  return { url: session.url };
}

export async function listPayments(tenantId) {
  return SubscriptionPayment.find({ tenantId }).sort({ createdAt: -1 }).limit(100).lean();
}

// Refunds the latest successful payment (used when an application is rejected).
export async function refundLatestPayment(tenantId) {
  const payment = await SubscriptionPayment.findOne({ tenantId, status: 'succeeded' }).sort({ createdAt: -1 });
  if (!payment) return null;
  if (payment.provider === 'stripe' && payment.stripe?.paymentIntentId) {
    await getStripe().refunds.create({ payment_intent: payment.stripe.paymentIntentId }, { idempotencyKey: `sub-refund-${payment._id}` });
  }
  payment.status = 'refunded';
  payment.refundedAmount = payment.amount;
  payment.refundedAt = new Date();
  await payment.save();
  return payment;
}

// Complimentary / legacy subscriptions have no Stripe renewal: they lapse at currentPeriodEnd.
// Cheap, throttled sweep called from hot paths (public listing, owner access).
let lastSweep = 0;
export async function expireLapsedSubscriptions({ force = false } = {}) {
  if (!force && Date.now() - lastSweep < 60_000) return;
  lastSweep = Date.now();
  await Tenant.updateMany(
    {
      'subscription.status': 'active',
      'subscription.stripeSubscriptionId': { $in: [null, ''] },
      'subscription.currentPeriodEnd': { $lt: new Date() },
    },
    { $set: { 'subscription.status': 'expired' } },
  ).catch((err) => logger.error('Subscription sweep failed:', err.message));
}
