import mongoose from 'mongoose';

// One row per subscription invoice attempt of a B&B owner, written by the Stripe webhook
// (provider "stripe"). Older rows from the retired mock checkout have provider "mock".
const subscriptionPaymentSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    plan: { type: String, required: true }, // Plan.code
    planName: String,
    billingCycle: { type: String, required: true },
    amount: { type: Number, required: true }, // cents
    currency: { type: String, default: 'eur' },
    status: { type: String, enum: ['succeeded', 'failed', 'refunded'], required: true },
    refundedAt: Date,
    refundedAmount: { type: Number, default: 0 },
    failureReason: String,
    card: { brand: String, last4: String, expMonth: Number, expYear: Number },
    provider: { type: String, default: 'stripe' },
    reference: { type: String, required: true }, // invoice number (Stripe) or MOCK-…
    billingReason: String, // subscription_create | subscription_cycle | subscription_update …
    periodStart: Date,
    periodEnd: Date,
    stripe: {
      invoiceId: String,
      paymentIntentId: String,
      chargeId: String,
      subscriptionId: String,
      hostedInvoiceUrl: String,
    },
  },
  { timestamps: true },
);

// One row per Stripe invoice (webhooks may be delivered more than once)
subscriptionPaymentSchema.index(
  { 'stripe.invoiceId': 1 },
  { unique: true, partialFilterExpression: { 'stripe.invoiceId': { $type: 'string' } } },
);

export default mongoose.model('SubscriptionPayment', subscriptionPaymentSchema);
