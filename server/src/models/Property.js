import mongoose from 'mongoose';
import { AMENITY_KEYS } from '../config/amenities.js';

const { ObjectId } = mongoose.Schema.Types;

const photoSchema = new mongoose.Schema(
  { url: { type: String, required: true }, caption: { type: String, maxlength: 140 } },
  { _id: true },
);

// A listing (hotel, B&B, apartment…). An owner (tenant) can have several, up to their plan limit.
const propertySchema = new mongoose.Schema(
  {
    tenantId: { type: ObjectId, ref: 'Tenant', required: true, index: true },
    storefrontId: { type: ObjectId, ref: 'Storefront', default: null, index: true }, // the owner's storefront it is listed in
    slug: { type: String, required: true, unique: true, lowercase: true }, // public page → /p/:slug
    name: { type: String, required: true, trim: true, maxlength: 120 },
    tagline: { type: String, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 5000 },

    categoryId: { type: ObjectId, ref: 'Category', default: null, index: true }, // e.g. Hotels
    subcategoryId: { type: ObjectId, ref: 'Category', default: null, index: true }, // e.g. Boutique hotel
    themeIds: [{ type: ObjectId, ref: 'Category' }], // e.g. Seaside, Pet friendly
    starRating: { type: Number, min: 0, max: 5, default: 0 },

    address: {
      line1: { type: String, trim: true, maxlength: 200 },
      city: { type: String, trim: true, maxlength: 100, index: true },
      region: { type: String, trim: true, maxlength: 100 },
      postalCode: { type: String, trim: true, maxlength: 20 },
      country: { type: String, trim: true, default: 'IT', maxlength: 2 },
    },
    contact: {
      phone: { type: String, trim: true, maxlength: 30 },
      email: { type: String, trim: true, lowercase: true, maxlength: 120 },
      website: { type: String, trim: true, maxlength: 200 },
    },

    checkIn: { from: { type: String, default: '15:00' }, until: { type: String, default: '20:00' } },
    checkOut: { until: { type: String, default: '11:00' } },
    policies: {
      cancellation: { type: String, enum: ['flexible', 'moderate', 'strict', 'nonRefundable'], default: 'moderate' },
      childrenAllowed: { type: Boolean, default: true },
      petsAllowed: { type: Boolean, default: false },
      smokingAllowed: { type: Boolean, default: false },
      partiesAllowed: { type: Boolean, default: false },
    },
    houseRules: { type: String, trim: true, maxlength: 2000 },
    // How guests book: pay online by card (Stripe) or at the property; instant or owner-approved.
    booking: {
      paymentMode: { type: String, enum: ['property', 'online'], default: 'property' },
      instantBook: { type: Boolean, default: true },
    },
    languages: [{ type: String, enum: ['it', 'en', 'de', 'fr', 'es'] }],
    amenities: [{ type: String, enum: AMENITY_KEYS }],
    photos: { type: [photoSchema], default: [] }, // first photo = cover

    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    setupCompletedAt: Date, // set when the owner finishes the "add property" wizard
    publishedAt: Date,
    adminHidden: { type: Boolean, default: false }, // super admin can unlist
    featured: { type: Boolean, default: false }, // super admin can feature on the landing page

    // Denormalised from rooms for fast listing/search
    priceFrom: { type: Number, default: 0 }, // cents per night
    compareAtFrom: { type: Number, default: 0 }, // typical OTA price, cents
    maxGuests: { type: Number, default: 0 },
    rating: { average: { type: Number, default: 0 }, count: { type: Number, default: 0 } },
  },
  { timestamps: true },
);

propertySchema.index({ status: 1, adminHidden: 1, featured: -1 });

export default mongoose.model('Property', propertySchema);
