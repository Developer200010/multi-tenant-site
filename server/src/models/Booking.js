import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// Booking status (the reservation) and payment status (the money) are tracked separately.
//   pending   → waiting for online payment, or for the owner to accept a request
//   confirmed → reservation is firm
//   rejected  → owner declined a request
//   cancelled → cancelled by guest, owner or admin
//   completed → stay finished
//   no_show   → guest did not arrive
//   expired   → online payment was not completed in time
export const BOOKING_STATUSES = ['pending', 'confirmed', 'rejected', 'cancelled', 'completed', 'no_show', 'expired'];
// Statuses that occupy rooms in the inventory
export const HOLDING_STATUSES = ['pending', 'confirmed'];
export const PAYMENT_STATUSES = ['unpaid', 'pending', 'paid', 'partially_refunded', 'refunded', 'failed'];
export const PAYMENT_METHODS = ['online', 'property', 'manual'];

const historySchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    actorId: { type: ObjectId, ref: 'User' },
    role: String, // guest | owner | superadmin | system
    action: { type: String, required: true }, // created, confirmed, cancelled, updated, paid, refunded…
    note: { type: String, maxlength: 500 },
  },
  { _id: false },
);

const bookingSchema = new mongoose.Schema(
  {
    reference: { type: String, required: true, unique: true }, // shown to guests, e.g. DM-7K3QX9PA
    tenantId: { type: ObjectId, ref: 'Tenant', required: true, index: true },
    storefrontId: { type: ObjectId, ref: 'Storefront', default: null },
    propertyId: { type: ObjectId, ref: 'Property', required: true, index: true },
    roomId: { type: ObjectId, ref: 'Room', required: true },
    guestUserId: { type: ObjectId, ref: 'User', default: null, index: true }, // the visitor account

    // Snapshots: what the guest booked, even if the listing changes later
    property: {
      name: String,
      slug: String,
      city: String,
      address: String,
      cover: String,
      checkInFrom: String,
      checkInUntil: String,
      checkOutUntil: String,
      cancellationPolicy: { type: String, default: 'moderate' },
      contactEmail: String,
      contactPhone: String,
    },
    room: { name: String, type: { type: String } },

    checkIn: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    checkOut: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    nights: { type: Number, required: true, min: 1 },
    guests: {
      adults: { type: Number, required: true, min: 1, max: 30 },
      children: { type: Number, default: 0, min: 0, max: 30 },
    },
    guest: {
      firstName: { type: String, required: true, trim: true, maxlength: 60 },
      lastName: { type: String, required: true, trim: true, maxlength: 60 },
      email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
      phone: { type: String, trim: true, maxlength: 30 },
      arrivalTime: { type: String, trim: true, maxlength: 5 },
      specialRequests: { type: String, trim: true, maxlength: 1000 },
    },
    pricing: {
      nightlyRate: { type: Number, required: true, min: 0 }, // cents
      subtotal: { type: Number, required: true, min: 0 },
      total: { type: Number, required: true, min: 0 },
      currency: { type: String, default: 'eur' },
    },

    status: { type: String, enum: BOOKING_STATUSES, default: 'pending', index: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'unpaid', index: true },
    payment: {
      method: { type: String, enum: PAYMENT_METHODS, default: 'property' },
      stripeSessionId: { type: String, index: { unique: true, partialFilterExpression: { 'payment.stripeSessionId': { $type: 'string' } } } },
      stripeSessionUrl: String,
      paymentIntentId: String,
      amountPaid: { type: Number, default: 0 },
      amountRefunded: { type: Number, default: 0 },
      paidAt: Date,
      refundedAt: Date,
      failureReason: String,
    },
    requiresApproval: { type: Boolean, default: false }, // owner must accept (request to book)
    holdExpiresAt: { type: Date, default: null }, // pending online payment: rooms are released after this
    inventoryHeld: { type: Boolean, default: false }, // nights currently counted in RoomNight
    source: { type: String, enum: ['direct', 'admin', 'owner'], default: 'direct' },
    confirmedAt: Date,
    cancellation: {
      at: Date,
      by: { type: ObjectId, ref: 'User' },
      role: String,
      reason: { type: String, maxlength: 500 },
      refundAmount: Number,
    },
    ownerNote: { type: String, trim: true, maxlength: 2000 }, // internal, never shown to the guest
    history: { type: [historySchema], default: [] },
  },
  { timestamps: true },
);

bookingSchema.index({ tenantId: 1, checkIn: 1 });
bookingSchema.index({ status: 1, holdExpiresAt: 1 });
bookingSchema.index({ createdAt: -1 });

export default mongoose.model('Booking', bookingSchema);
