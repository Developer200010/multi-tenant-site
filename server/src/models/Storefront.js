import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// Hero carousel slide. The owner uploads the image and optionally adds a headline / sub-headline.
const slideSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    title: { type: String, trim: true, maxlength: 80 },
    subtitle: { type: String, trim: true, maxlength: 160 },
  },
  { _id: true },
);

// A storefront is the owner's own "mini website" (think YouTube channel):
// a branded landing page with a carousel, about, contact and all of its properties.
// An owner can run several storefronts; every property belongs to one of them.
export const STOREFRONT_LANGUAGES = ['it', 'en', 'de', 'fr', 'es'];

const storefrontSchema = new mongoose.Schema(
  {
    tenantId: { type: ObjectId, ref: 'Tenant', required: true, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true }, // public page → /s/:slug
    name: { type: String, required: true, trim: true, maxlength: 80 },
    tagline: { type: String, trim: true, maxlength: 140 },
    about: { type: String, trim: true, maxlength: 5000 },
    highlights: [{ type: String, trim: true, maxlength: 60 }], // short selling points ("Breakfast included")
    establishedYear: { type: Number, min: 1800, max: 2100 },
    languages: [{ type: String, enum: STOREFRONT_LANGUAGES }],

    logo: { type: String, default: null },
    accentColor: { type: String, default: '#0f4c5c', match: /^#[0-9a-f]{6}$/i },
    slides: { type: [slideSchema], default: [] },

    location: {
      address: { type: String, trim: true, maxlength: 200 },
      city: { type: String, trim: true, maxlength: 100, index: true },
      region: { type: String, trim: true, maxlength: 100 },
      postalCode: { type: String, trim: true, maxlength: 20 },
      country: { type: String, trim: true, default: 'IT', maxlength: 2 },
    },
    contact: {
      phone: { type: String, trim: true, maxlength: 30 },
      whatsapp: { type: String, trim: true, maxlength: 30 },
      email: { type: String, trim: true, lowercase: true, maxlength: 120 },
      website: { type: String, trim: true, maxlength: 200 },
      hours: { type: String, trim: true, maxlength: 120 }, // e.g. "Every day 8:00–22:00"
    },
    socials: {
      instagram: { type: String, trim: true, maxlength: 200 },
      facebook: { type: String, trim: true, maxlength: 200 },
      tiktok: { type: String, trim: true, maxlength: 200 },
      youtube: { type: String, trim: true, maxlength: 200 },
    },

    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    publishedAt: Date,
    adminHidden: { type: Boolean, default: false }, // super admin can unlist
    featured: { type: Boolean, default: false }, // super admin can feature on the landing page
  },
  { timestamps: true },
);

storefrontSchema.index({ status: 1, adminHidden: 1, featured: -1 });

export default mongoose.model('Storefront', storefrontSchema);
