import api from './api';

const data = (r) => r.data;

export const authApi = {
  registerGuest: (body) => api.post('/auth/register/guest', body).then(data),
  registerOwner: (body) => api.post('/auth/register/owner', body).then(data),
  login: (body) => api.post('/auth/login', body).then(data),
  checkAvailability: (body) => api.post('/auth/check-availability', body).then(data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me').then(data),
  updateMe: (body) => api.patch('/auth/me', body).then(data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }).then(data),
  resetPassword: (token, password) => api.post('/auth/reset-password', { token, password }).then(data),
  changePassword: (body) => api.post('/auth/change-password', body).then(data),
};

// Owner plan & billing (Stripe)
export const billingApi = {
  plans: () => api.get('/billing/plans').then(data),
  subscription: () => api.get('/billing/subscription').then(data),
  checkout: (body) => api.post('/billing/checkout', body).then(data), // → { url } of Stripe Checkout
  syncCheckout: (sessionId) => api.post('/billing/checkout/sync', { sessionId }).then(data),
  changePlan: (body) => api.post('/billing/change-plan', body).then(data),
  cancel: () => api.post('/billing/cancel').then(data),
  resume: () => api.post('/billing/resume').then(data),
  portal: () => api.post('/billing/portal').then(data),
  payments: () => api.get('/billing/payments').then(data),
};

export const ownerApi = {
  dashboard: () => api.get('/owner/dashboard').then(data),
  acknowledgeApproval: () => api.post('/owner/acknowledge-approval').then(data),
};

// Subscription statuses that keep the owner panel open (past_due = Stripe is retrying a renewal)
export const LIVE_SUBSCRIPTION = ['active', 'past_due'];

// Where each role lands after login. Owners move through: plan → review → approved screen → dashboard.
export function homeFor(user, tenant) {
  if (!user) return '/';
  if (user.role === 'superadmin') return '/super-admin';
  if (user.role === 'owner') {
    const status = tenant?.status;
    if (status === 'pending_payment') return '/onboarding/plan';
    if (status === 'active') {
      if (!LIVE_SUBSCRIPTION.includes(tenant.subscription?.status)) return '/onboarding/plan';
      return tenant.review?.acknowledgedAt ? '/owner' : '/onboarding/status';
    }
    return '/onboarding/status'; // pending_review, rejected, suspended
  }
  return '/';
}
