import mongoose from 'mongoose';
import { PLAN_IDS, BILLING_CYCLES } from '../config/plans.js';

// Lifecycle of a B2B owner account (tenant):
//   pending_payment → (checkout) → pending_review → (admin approves) → active
//                                                 ↘ (admin rejects) → rejected
//   active ⇄ suspended (by super admin)
export const TENANT_STATUSES = ['pending_payment', 'pending_review', 'active', 'rejected', 'suspended'];

const subscriptionSchema = new mongoose.Schema(
  {
    plan: { type: String, enum: [...PLAN_IDS, null], default: null },
    billingCycle: { type: String, enum: [...BILLING_CYCLES, null], default: null },
    status: { type: String, enum: ['none', 'active', 'past_due', 'canceled'], default: 'none' },
    currentPeriodStart: Date,
    currentPeriodEnd: Date,
    complimentary: { type: Boolean, default: false }, // granted by super admin without payment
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

// A tenant = one B2B owner business (one property in the MVP).
const tenantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    status: { type: String, enum: TENANT_STATUSES, default: 'pending_payment', index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    subscription: { type: subscriptionSchema, default: () => ({}) },
    review: { type: reviewSchema, default: () => ({}) },
    notes: { type: String, maxlength: 2000 }, // internal, super admin only
  },
  { timestamps: true },
);

tenantSchema.virtual('isLive').get(function isLive() {
  return this.status === 'active' && this.subscription?.status === 'active';
});

tenantSchema.methods.toSummary = function toSummary() {
  return {
    id: this._id,
    name: this.name,
    slug: this.slug,
    status: this.status,
    subscription: this.subscription,
    review: {
      submittedAt: this.review?.submittedAt,
      reviewedAt: this.review?.reviewedAt,
      reason: this.review?.reason,
      acknowledgedAt: this.review?.acknowledgedAt,
    },
  };
};

export default mongoose.model('Tenant', tenantSchema);
