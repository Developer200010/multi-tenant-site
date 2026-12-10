import { z } from 'zod';
import { BOOKING_STATUSES, PAYMENT_STATUSES } from '../../models/Booking.js';

const date = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date');
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const nameField = z.string().trim().min(1, 'Required').max(60);
const time = z.union([z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM'), z.literal('')]).optional();
const cents = z.coerce.number().int().min(0).max(100_000_000);

const guestDetails = {
  firstName: nameField,
  lastName: nameField,
  email: z.string().trim().toLowerCase().email('Enter a valid email').max(254),
  phone: z.string().trim().max(30).optional(),
  arrivalTime: time,
  specialRequests: z.string().trim().max(1000).optional(),
};

export const quoteSchema = z.object({
  checkIn: date,
  checkOut: date,
  adults: z.coerce.number().int().min(1).max(30).default(2),
  children: z.coerce.number().int().min(0).max(30).default(0),
});

export const createBookingSchema = z.object({
  propertySlug: z.string().trim().min(1).max(80),
  roomId: objectId,
  checkIn: date,
  checkOut: date,
  adults: z.coerce.number().int().min(1, 'At least 1 adult').max(30),
  children: z.coerce.number().int().min(0).max(30).default(0),
  guest: z.object({ ...guestDetails, email: guestDetails.email.optional() }),
  acceptPolicy: z.literal(true, { message: 'Please accept the booking conditions' }),
});

export const guestUpdateSchema = z.object({
  checkIn: date.optional(),
  checkOut: date.optional(),
  adults: z.coerce.number().int().min(1).max(30).optional(),
  children: z.coerce.number().int().min(0).max(30).optional(),
  guest: z.object(guestDetails).partial().optional(),
});

export const cancelSchema = z.object({ reason: z.string().trim().max(500).optional() });
export const syncSchema = z.object({ sessionId: z.string().trim().regex(/^cs_\w+$/, 'Invalid session') });

// Owner/admin edit: dates, room, guests, details, internal note, price override
export const hostUpdateSchema = guestUpdateSchema.extend({
  roomId: objectId.optional(),
  ownerNote: z.string().trim().max(2000).optional(),
  total: cents.optional(),
});

export const actionSchema = z.object({
  reason: z.string().trim().max(500).optional(),
  refundAmount: cents.optional(),
  amount: cents.optional(),
});

export const adminCreateSchema = z.object({
  propertyId: objectId,
  roomId: objectId,
  checkIn: date,
  checkOut: date,
  adults: z.coerce.number().int().min(1).max(30),
  children: z.coerce.number().int().min(0).max(30).default(0),
  guestUserId: z.union([objectId, z.literal('')]).optional().transform((v) => v || undefined),
  guest: z.object(guestDetails).partial().optional(),
  status: z.enum(['pending', 'confirmed', 'completed']).optional(),
  paymentStatus: z.enum(['unpaid', 'paid']).optional(),
  total: cents.optional(),
  ownerNote: z.string().trim().max(2000).optional(),
});

export const adminStatusSchema = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  reason: z.string().trim().max(500).optional(),
}).refine((d) => d.status || d.paymentStatus, { message: 'Choose a status' });

export const refundSchema = z.object({
  amount: cents.optional(),
  note: z.string().trim().max(300).optional(),
});
