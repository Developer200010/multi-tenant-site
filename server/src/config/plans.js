// Subscription plans for B&B owners. Prices in EUR cents.
// NOTE: placeholder pricing — confirm with client before launch.
export const PLANS = {
  starter: {
    id: 'starter',
    monthly: 1900,
    yearly: 19000, // 2 months free
    limits: { properties: 2, rooms: 5 }, // rooms = total units across all properties
    features: ['bookingPage', 'directBookings', 'icalSync', 'calendar', 'stripePayments', 'emailSupport'],
  },
  professional: {
    id: 'professional',
    monthly: 3900,
    yearly: 39000,
    limits: { properties: 5, rooms: 15 },
    features: [
      'everythingStarter', 'aiConcierge', 'smartPricing', 'promotions', 'guestCrm', 'customBranding',
    ],
    popular: true,
  },
  premium: {
    id: 'premium',
    monthly: 7900,
    yearly: 79000,
    limits: { properties: null, rooms: null }, // unlimited
    features: [
      'everythingProfessional', 'channelManager', 'ratePush', 'unlimitedRooms', 'prioritySupport',
    ],
  },
};

export const PLAN_IDS = Object.keys(PLANS);
export const BILLING_CYCLES = ['monthly', 'yearly'];
export const CURRENCY = 'eur';

export function planPrice(planId, cycle) {
  const plan = PLANS[planId];
  if (!plan || !BILLING_CYCLES.includes(cycle)) return null;
  return plan[cycle];
}
