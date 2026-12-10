import mongoose from 'mongoose';
import { BILLING_CYCLES } from '../config/plans.js';

// Lifecycle of a B2B owner account (tenant):
//   pending_payment → (checkout) → pending_review → (admin approves) → active
//                                                 ↘ (admin rejects) → rejected
//   active ⇄ suspended (by super admin)
export const TENANT_STATUSES = ['pending_payment', 'pending_review', 'active', 'rejected', 'suspended'];

// none      → never subscribed
// active    → paid (or complimentary) and within the period
// past_due  → renewal payment failed, Stripe is retrying (owner keeps access, sees a warning)
// canceled  → ended (cancelled, refunded, unpaid) — no access
// expired   → a non-Stripe (complimentary/legacy) period ran out — no access
export const SUBSCRIPTION_STATUSES = ['none', 'active', 'past_due', 'canceled', 'expired'];

const subscriptionSchema = new mongoose.Schema(
  {
    plan: { type: String, default: null }, // Plan.code
    planName: { type: String, default: null }, // denormalised for display (kept in sync when a plan is renamed)
    billingCycle: { type: String, enum: [...BILLING_CYCLES, null], default: null },
    status: { type: String, enum: SUBSCRIPTION_STATUSES, default: 'none' },
    currentPeriodStart: Date,
    currentPeriodEnd: Date, // null on complimentary plans = no end
    cancelAtPeriodEnd: { type: Boolean, default: false },
    canceledAt: Date,
    complimentary: { type: Boolean, default: false }, // granted by super admin without payment
    // Stripe Billing
    stripeSubscriptionId: { type: String, default: null },
    stripePriceId: { type: String, default: null },
    stripeStatus: { type: String, default: null }, // raw Stripe status (active, past_due, incomplete…)
  },
  { _id: false },
);

const reviewSchema = new mongoose.Schema(
  {
    submittedAt: Date,
    reviewedAt: Date,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reason: String, // rejection / suspension reason, shown to the owner
    acknowledgedAt: Date, // owner has seen the "approved" screen
  },
  { _id: false },
);

// A tenant = one B2B owner business.
const tenantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    status: { type: String, enum: TENANT_STATUSES, default: 'pending_payment', index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    subscription: { type: subscriptionSchema, default: () => ({}) },
    review: { type: reviewSchema, default: () => ({}) },
    stripeCustomerId: { type: String, default: null, index: true },
    // Open Stripe Checkout session — reused instead of creating duplicates
    pendingCheckout: {
      sessionId: String,
      url: String,
      plan: String,
      billingCycle: String,
      expiresAt: Date,
    },
    notes: { type: String, maxlength: 2000 }, // internal, super admin only
  },
  { timestamps: true },
);

tenantSchema.index({ 'subscription.stripeSubscriptionId': 1 }, { sparse: true });

tenantSchema.virtual('isLive').get(function isLive() {
  return this.status === 'active' && this.subscription?.status === 'active';
});

// Subscription statuses that keep the owner panel open
export const ACCESS_STATUSES = ['active', 'past_due'];

tenantSchema.methods.toSummary = function toSummary() {
  const s = this.subscription || {};
  return {
    id: this._id,
    name: this.name,
    slug: this.slug,
    status: this.status,
    subscription: {
      plan: s.plan,
      planName: s.planName,
      billingCycle: s.billingCycle,
      status: s.status,
      currentPeriodStart: s.currentPeriodStart,
      currentPeriodEnd: s.currentPeriodEnd,
      cancelAtPeriodEnd: !!s.cancelAtPeriodEnd,
      complimentary: !!s.complimentary,
      managedByStripe: !!s.stripeSubscriptionId,
    },
    review: {
      submittedAt: this.review?.submittedAt,
      reviewedAt: this.review?.reviewedAt,
      reason: this.review?.reason,
      acknowledgedAt: this.review?.acknowledgedAt,
    },
  };
};

export default mongoose.model('Tenant', tenantSchema);
