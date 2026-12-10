// Subscription plans live in the database (Plan model) and are managed by the Super Admin.
// This file only holds shared constants and the plans seeded on first start.
export const BILLING_CYCLES = ['monthly', 'yearly'];
export const CURRENCY = 'eur';

// Seeded once (migration "2026-12-dynamic-plans") so existing tenants keep their plan codes.
// Prices in EUR cents; null limit = unlimited.
export const DEFAULT_PLANS = [
  {
    code: 'starter',
    name: 'Starter',
    description: 'For small B&Bs getting their first direct bookings.',
    prices: { monthly: 1900, yearly: 19000 },
    limits: { storefronts: 1, properties: 2, rooms: 5 },
    features: ['Branded booking page', 'Unlimited direct bookings', 'Reservation calendar', 'Online card payments', 'Email support'],
    sortOrder: 1,
  },
  {
    code: 'professional',
    name: 'Professional',
    description: 'Everything to grow direct bookings and save time with AI.',
    prices: { monthly: 3900, yearly: 39000 },
    limits: { storefronts: 3, properties: 5, rooms: 15 },
    features: ['Everything in Starter', 'AI concierge (Italian & English)', 'Discount codes & campaigns', 'Guest profiles & history', 'Custom colours & photos'],
    popular: true,
    sortOrder: 2,
  },
  {
    code: 'premium',
    name: 'Premium',
    description: 'Full channel management for busy properties.',
    prices: { monthly: 7900, yearly: 79000 },
    limits: { storefronts: null, properties: null, rooms: null },
    features: ['Everything in Professional', 'Real-time channel manager', 'Push rates to OTAs', 'Unlimited rooms', 'Priority support'],
    sortOrder: 3,
  },
];
