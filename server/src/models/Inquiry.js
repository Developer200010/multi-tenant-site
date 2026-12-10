import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// A message a visitor sends from a storefront's contact form.
const inquirySchema = new mongoose.Schema(
  {
    tenantId: { type: ObjectId, ref: 'Tenant', required: true, index: true },
    storefrontId: { type: ObjectId, ref: 'Storefront', required: true, index: true },
    propertyId: { type: ObjectId, ref: 'Property', default: null },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
    phone: { type: String, trim: true, maxlength: 30 },
    checkIn: String, // YYYY-MM-DD, optional
    checkOut: String,
    guests: { type: Number, min: 1, max: 50 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    read: { type: Boolean, default: false, index: true },
    ip: String,
  },
  { timestamps: true },
);

export default mongoose.model('Inquiry', inquirySchema);
