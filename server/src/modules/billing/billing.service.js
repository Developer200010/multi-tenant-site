import crypto from 'node:crypto';
import Tenant from '../../models/Tenant.js';
import SubscriptionPayment from '../../models/SubscriptionPayment.js';
import ApiError from '../../utils/ApiError.js';
import { PLANS, CURRENCY, planPrice } from '../../config/plans.js';
import { cardBrand, luhnValid, mockCharge } from './card.js';

export function listPlans() {
  return { currency: CURRENCY, plans: Object.values(PLANS) };
}

function addPeriod(date, cycle) {
  const end = new Date(date);
  if (cycle === 'yearly') end.setFullYear(end.getFullYear() + 1);
  else end.setMonth(end.getMonth() + 1);
  return end;
}

// MOCK checkout: validates the card, records a payment and activates the plan.
// Replace with Stripe Billing (Checkout in subscription mode + webhooks) later.
export async function checkout({ tenantId, userId, plan, billingCycle, card }) {
  const tenant = await Tenant.findById(tenantId);
  if (!tenant) throw ApiError.notFound('Tenant not found');
  if (['suspended', 'rejected'].includes(tenant.status)) {
    throw ApiError.forbidden('This account cannot purchase a plan. Please contact support.');
  }

  const amount = planPrice(plan, billingCycle);
  if (amount == null) throw ApiError.badRequest('Unknown plan');

  const number = card.number.replace(/\D/g, '');
  if (!luhnValid(number)) throw ApiError.badRequest('Card number is invalid', { 'card.number': 'Card number is invalid' });

  const result = mockCharge({ number, expMonth: card.expMonth, expYear: card.expYear });
  const payment = await SubscriptionPayment.create({
    tenantId,
    userId,
    plan,
    billingCycle,
    amount,
    currency: CURRENCY,
    status: result.ok ? 'succeeded' : 'failed',
    failureReason: result.reason,
    card: { brand: cardBrand(number), last4: number.slice(-4), expMonth: card.expMonth, expYear: card.expYear },
    reference: `MOCK-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
  });

  if (!result.ok) {
    throw new ApiError(402, 'Your card was declined', { code: result.reason });
  }

  const now = new Date();
  tenant.subscription = {
    plan,
    billingCycle,
    status: 'active',
    currentPeriodStart: now,
    currentPeriodEnd: addPeriod(now, billingCycle),
    complimentary: false,
  };
  // First payment submits the application for review; approved accounts stay active (plan change/renewal).
  if (tenant.status === 'pending_payment') {
    tenant.status = 'pending_review';
    tenant.review = { submittedAt: now };
  }
  await tenant.save();

  return { tenant, payment };
}

export async function listPayments(tenantId) {
  return SubscriptionPayment.find({ tenantId }).sort({ createdAt: -1 }).limit(50).lean();
}

// MOCK refund of the latest successful payment (used when an application is rejected).
export async function refundLatestPayment(tenantId) {
  const payment = await SubscriptionPayment.findOne({ tenantId, status: 'succeeded' }).sort({ createdAt: -1 });
  if (!payment) return null;
  payment.status = 'refunded';
  payment.refundedAt = new Date();
  await payment.save();
  return payment;
}
