import { z } from 'zod';
import { AMENITY_KEYS } from '../../config/amenities.js';
import { ROOM_TYPES, BED_TYPES } from '../../models/Room.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM');
const optionalText = (max) => z.string().trim().max(max).optional();
const cents = z.coerce.number().int().min(0).max(10_000_000);

// Partial update — each editor section sends only its own fields.
export const updatePropertySchema = z.object({
  name: z.string().trim().min(2, 'Enter a property name').max(120).optional(),
  tagline: optionalText(140),
  description: optionalText(5000),
  storefrontId: objectId.optional(),
  categoryId: objectId.nullable().optional(),
  subcategoryId: objectId.nullable().optional(),
  themeIds: z.array(objectId).max(8).optional(),
  starRating: z.coerce.number().int().min(0).max(5).optional(),
  address: z.object({
    line1: optionalText(200),
    city: optionalText(100),
    region: optionalText(100),
    postalCode: optionalText(20),
    country: z.string().trim().length(2).optional(),
  }).optional(),
  contact: z.object({
    phone: optionalText(30),
    email: z.union([z.string().trim().email('Enter a valid email'), z.literal('')]).optional(),
    website: z.union([z.string().trim().url('Enter a valid URL (https://…)'), z.literal('')]).optional(),
  }).optional(),
  checkIn: z.object({ from: time, until: time }).optional(),
  checkOut: z.object({ until: time }).optional(),
  policies: z.object({
    cancellation: z.enum(['flexible', 'moderate', 'strict', 'nonRefundable']).optional(),
    childrenAllowed: z.boolean().optional(),
    petsAllowed: z.boolean().optional(),
    smokingAllowed: z.boolean().optional(),
    partiesAllowed: z.boolean().optional(),
  }).optional(),
  houseRules: optionalText(2000),
  booking: z.object({
    paymentMode: z.enum(['property', 'online']).optional(),
    instantBook: z.boolean().optional(),
  }).optional(),
  languages: z.array(z.enum(['it', 'en', 'de', 'fr', 'es'])).optional(),
  amenities: z.array(z.enum(AMENITY_KEYS)).optional(),
});

export const photosOrderSchema = z.object({
  order: z.array(objectId).min(1),
});

export const photoCaptionSchema = z.object({ caption: z.string().trim().max(140) });

const roomBase = {
  name: z.string().trim().min(2, 'Enter a room name').max(100),
  type: z.enum(ROOM_TYPES),
  description: optionalText(1500),
  maxGuests: z.coerce.number().int().min(1).max(30),
  beds: z.array(z.object({ type: z.enum(BED_TYPES), count: z.coerce.number().int().min(1).max(20) })).max(10).default([]),
  sizeSqm: z.coerce.number().int().min(0).max(2000).optional(),
  quantity: z.coerce.number().int().min(1).max(200).default(1),
  basePrice: cents.refine((v) => v >= 100, 'Price must be at least €1'),
  compareAtPrice: cents.optional(),
  amenities: z.array(z.enum(AMENITY_KEYS)).default([]),
  active: z.boolean().default(true),
};

export const createRoomSchema = z.object(roomBase);
export const updateRoomSchema = z.object(roomBase).partial();

// Creating a property (end of the wizard's first step): name and type are required.
export const createPropertySchema = updatePropertySchema.extend({
  name: z.string({ message: 'Enter a property name' }).trim().min(2, 'Enter a property name').max(120),
  categoryId: z.string({ message: 'Choose a property type' }).regex(/^[a-f\d]{24}$/i, 'Choose a property type'),
});
