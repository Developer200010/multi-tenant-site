import mongoose from 'mongoose';

// Record of a plan payment by a B&B owner.
// Currently produced by the mock checkout; will be fed by Stripe Billing later.
const subscriptionPaymentSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    plan: { type: String, required: true },
    billingCycle: { type: String, required: true },
    amount: { type: Number, required: true }, // cents
    currency: { type: String, default: 'eur' },
    status: { type: String, enum: ['succeeded', 'failed', 'refunded'], required: true },
    refundedAt: Date,
    failureReason: String,
    card: { brand: String, last4: String, expMonth: Number, expYear: Number },
    provider: { type: String, default: 'mock' },
    reference: { type: String, required: true },
  },
  { timestamps: true },
);

export default mongoose.model('SubscriptionPayment', subscriptionPaymentSchema);
