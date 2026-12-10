import mongoose from 'mongoose';

// A B2B subscription plan, fully managed by the Super Admin.
// `code` is the stable identifier stored on tenants (tenant.subscription.plan); it cannot change after creation.
// Stripe objects are created lazily on first checkout and replaced when a price changes (Stripe prices are immutable).
const limitField = { type: Number, min: 0, default: null }; // null = unlimited

const planSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9-]{2,40}$/ },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    currency: { type: String, default: 'eur', lowercase: true },
    // Price per billing cycle in cents. A null cycle is not offered.
    prices: {
      monthly: { type: Number, min: 0, default: null },
      yearly: { type: Number, min: 0, default: null },
    },
    limits: { storefronts: limitField, properties: limitField, rooms: limitField },
    features: { type: [{ type: String, trim: true, maxlength: 120 }], default: [] },
    popular: { type: Boolean, default: false },
    active: { type: Boolean, default: true, index: true }, // inactive = hidden from the catalogue, existing subscribers keep it
    sortOrder: { type: Number, default: 0 },
    stripe: {
      productId: String,
      prices: {
        monthly: { id: String, amount: Number },
        yearly: { id: String, amount: Number },
      },
    },
  },
  { timestamps: true },
);

planSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    code: this.code,
    name: this.name,
    description: this.description,
    currency: this.currency,
    prices: { monthly: this.prices?.monthly ?? null, yearly: this.prices?.yearly ?? null },
    limits: {
      storefronts: this.limits?.storefronts ?? null,
      properties: this.limits?.properties ?? null,
      rooms: this.limits?.rooms ?? null,
    },
    features: this.features || [],
    popular: !!this.popular,
    active: this.active,
    sortOrder: this.sortOrder,
  };
};

export default mongoose.model('Plan', planSchema);
