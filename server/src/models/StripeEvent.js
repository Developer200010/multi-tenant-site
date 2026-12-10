import mongoose from 'mongoose';

// Processed Stripe webhook events. _id = Stripe event id, so a redelivered event is skipped.
const stripeEventSchema = new mongoose.Schema(
  {
    _id: { type: String },
    type: { type: String, required: true },
    status: { type: String, enum: ['processing', 'processed'], default: 'processing' },
    error: String,
  },
  { timestamps: true },
);

stripeEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 }); // keep 90 days

export default mongoose.model('StripeEvent', stripeEventSchema);
