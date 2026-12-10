import mongoose from 'mongoose';
import { AMENITY_KEYS } from '../config/amenities.js';

const { ObjectId } = mongoose.Schema.Types;

export const ROOM_TYPES = ['single', 'double', 'twin', 'triple', 'family', 'suite', 'apartment', 'dorm', 'entirePlace'];
export const BED_TYPES = ['single', 'double', 'queen', 'king', 'sofaBed', 'bunk'];

// Explicit sub-schemas: a field literally named "type" needs typeKey disambiguation.
const bedSchema = new mongoose.Schema(
  { type: { type: String, enum: BED_TYPES, required: true }, count: { type: Number, min: 1, max: 20, default: 1 } },
  { _id: false },
);
const photoSchema = new mongoose.Schema({ url: { type: String, required: true } });

// A room type (e.g. "Deluxe double, sea view") with `quantity` identical units.
const roomSchema = new mongoose.Schema(
  {
    tenantId: { type: ObjectId, ref: 'Tenant', required: true, index: true },
    propertyId: { type: ObjectId, ref: 'Property', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    type: { type: String, enum: ROOM_TYPES, required: true },
    description: { type: String, trim: true, maxlength: 1500 },
    maxGuests: { type: Number, required: true, min: 1, max: 30 },
    beds: { type: [bedSchema], default: [] },
    sizeSqm: { type: Number, min: 0, max: 2000 },
    quantity: { type: Number, default: 1, min: 1, max: 200 },
    basePrice: { type: Number, required: true, min: 0 }, // cents per night
    compareAtPrice: { type: Number, min: 0 }, // typical OTA price, for "save X%" badges
    amenities: [{ type: String, enum: AMENITY_KEYS }],
    photos: { type: [photoSchema], default: [] },
    active: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export default mongoose.model('Room', roomSchema);
