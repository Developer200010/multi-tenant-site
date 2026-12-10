import { z } from 'zod';
import { STOREFRONT_LANGUAGES } from '../../models/Storefront.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const optionalText = (max) => z.string().trim().max(max).optional();
const url = z.union([z.string().trim().url('Enter a valid URL (https://…)').max(200), z.literal('')]).optional();
const phone = z.union([z.string().trim().regex(/^\+?[\d\s().-]{6,25}$/, 'Enter a valid phone number'), z.literal('')]).optional();

export const updateStorefrontSchema = z.object({
  name: z.string().trim().min(2, 'Enter a storefront name').max(80).optional(),
  slug: z.string().trim().toLowerCase()
    .min(3, 'Use at least 3 characters')
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes')
    .optional(),
  tagline: optionalText(140),
  about: optionalText(5000),
  highlights: z.array(z.string().trim().min(1).max(60)).max(8).optional(),
  establishedYear: z.union([z.coerce.number().int().min(1800).max(2100), z.null()]).optional(),
  languages: z.array(z.enum(STOREFRONT_LANGUAGES)).optional(),
  accentColor: z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a hex colour like #0f4c5c').optional(),
  location: z.object({
    address: optionalText(200),
    city: optionalText(100),
    region: optionalText(100),
    postalCode: optionalText(20),
    country: z.string().trim().length(2).optional(),
  }).optional(),
  contact: z.object({
    phone,
    whatsapp: phone,
    email: z.union([z.string().trim().email('Enter a valid email'), z.literal('')]).optional(),
    website: url,
    hours: optionalText(120),
  }).optional(),
  socials: z.object({ instagram: url, facebook: url, tiktok: url, youtube: url }).optional(),
});

export const createStorefrontSchema = updateStorefrontSchema.extend({
  name: z.string({ message: 'Enter a storefront name' }).trim().min(2, 'Enter a storefront name').max(80),
});

export const slideSchema = z.object({ title: optionalText(80), subtitle: optionalText(160) });
export const slidesOrderSchema = z.object({ order: z.array(objectId).min(1) });
export const inquiryReadSchema = z.object({ read: z.boolean() });

const date = z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal('')]).optional();
export const inquirySchema = z.object({
  name: z.string({ message: 'Enter your name' }).trim().min(2, 'Enter your name').max(100),
  email: z.string({ message: 'Enter your email' }).trim().email('Enter a valid email').max(120),
  phone,
  propertySlug: z.string().trim().max(80).optional(),
  checkIn: date,
  checkOut: date,
  guests: z.union([z.coerce.number().int().min(1).max(50), z.literal('')]).optional(),
  message: z.string({ message: 'Write a message' }).trim().min(10, 'Write at least 10 characters').max(2000),
  website: z.string().max(500).optional(), // honeypot — real visitors never fill it
});
