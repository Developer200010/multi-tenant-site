import { z } from 'zod';
import { refinePhone } from '../../utils/phone.js';

export const email = z.string().trim().toLowerCase().max(254, 'Email is too long').email('Enter a valid email');
export const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');
// Letters (any alphabet), spaces, apostrophes, dots and hyphens — e.g. "D'Angelo", "Anne-Marie"
export const name = z.string().trim().min(2, 'At least 2 characters').max(60, 'At most 60 characters')
  .regex(/^[\p{L}\p{M}][\p{L}\p{M}' ’.-]*$/u, 'Use letters only');
export const propertyName = z.string().trim().min(2, 'Enter your property name').max(120, 'At most 120 characters')
  .regex(/\p{L}/u, 'The name must contain letters');
export const phoneCountry = z.string().trim().toUpperCase().length(2, 'Select a country');
const acceptTerms = z.literal(true, { message: 'You must accept the Terms of Service and Privacy Policy' });
const visitorId = z.string().trim().max(64).regex(/^[\w-]+$/).optional();
const language = z.enum(['it', 'en']).optional();

export const registerGuestSchema = z.object({
  firstName: name,
  lastName: name,
  email,
  password,
  language,
  acceptTerms,
  visitorId,
});

export const registerOwnerSchema = z.object({
  firstName: name,
  lastName: name,
  email,
  password,
  phone: z.string().trim().max(30),
  phoneCountry,
  propertyName,
  language,
  acceptTerms,
  visitorId,
}).superRefine((d, ctx) => refinePhone(d, ctx));

// Live checks while filling the signup form
export const availabilitySchema = z.object({
  email: z.string().trim().toLowerCase().max(254).optional(),
  phone: z.string().trim().max(30).optional(),
  phoneCountry: z.string().trim().toUpperCase().length(2).optional(),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Required'),
  remember: z.boolean().optional(),
});

export const forgotPasswordSchema = z.object({ email });

// Profile fields a user may change themselves
export const updateMeSchema = z.object({
  language: z.enum(['it', 'en']).optional(),
  firstName: name.optional(),
  lastName: name.optional(),
  phone: z.string().trim().max(30).optional(),
  phoneCountry: phoneCountry.optional(),
}).superRefine((d, ctx) => { if (d.phone !== undefined) refinePhone(d, ctx, { required: false }); });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: password,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password,
});
