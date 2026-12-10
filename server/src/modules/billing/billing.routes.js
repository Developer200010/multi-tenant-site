import { Router } from 'express';
import { z } from 'zod';
import * as billing from './billing.service.js';
import * as plans from './plans.service.js';
import validate from '../../middleware/validate.js';
import { authenticate, requireRole, tenantScope } from '../../middleware/auth.js';
import { BILLING_CYCLES } from '../../config/plans.js';
import Tenant from '../../models/Tenant.js';
import ApiError from '../../utils/ApiError.js';
import { audit } from '../../utils/audit.js';
import { stripeEnabled } from '../../config/stripe.js';

// Owner plans & billing (the Stripe webhook is mounted separately in app.js).
const router = Router();

const planChoice = z.object({
  plan: z.string().trim().toLowerCase().min(1).max(40),
  billingCycle: z.enum(BILLING_CYCLES),
});
const sessionSchema = z.object({ sessionId: z.string().trim().regex(/^cs_[\w]+$/, 'Invalid session') });

// Public: active plans (pricing page + onboarding)
router.get('/plans', async (req, res) => res.json(await billing.catalogue()));

router.use(authenticate, requireRole('owner'), tenantScope);

async function loadTenant(req) {
  const tenant = await Tenant.findById(req.tenantId);
  if (!tenant) throw ApiError.notFound('Account not found');
  return tenant;
}

// Everything the "Plan & billing" page needs
router.get('/subscription', async (req, res) => {
  await billing.expireLapsedSubscriptions();
  const tenant = await loadTenant(req);
  const [plan, usage, payments, catalogue] = await Promise.all([
    plans.findByCode(tenant.subscription?.plan),
    plans.usageFor(tenant._id),
    billing.listPayments(tenant._id),
    plans.listActive(),
  ]);
  res.json({
    tenant: tenant.toSummary(),
    plan: plan ? plan.toPublic() : null,
    usage,
    payments,
    plans: catalogue,
    stripeEnabled: stripeEnabled(),
    hasBillingAccount: !!tenant.stripeCustomerId,
  });
});

router.post('/checkout', validate(planChoice), async (req, res) => {
  const result = await billing.startCheckout(req.tenantId, req.body);
  audit(req, 'subscription.checkout', { targetType: 'tenant', targetId: req.tenantId, meta: { plan: req.body.plan, cycle: req.body.billingCycle } });
  res.status(201).json(result);
});

// After Stripe redirects back: verify the session server-side and apply it.
router.post('/checkout/sync', validate(sessionSchema), async (req, res) => {
  const { tenant, checkoutStatus, paymentStatus } = await billing.syncCheckoutSession(req.tenantId, req.body.sessionId);
  const payments = await billing.listPayments(req.tenantId);
  res.json({ tenant: tenant.toSummary(), checkoutStatus, paymentStatus, payment: payments[0] || null });
});

router.post('/change-plan', validate(planChoice), async (req, res) => {
  const before = (await loadTenant(req)).subscription?.plan;
  const tenant = await billing.changePlan(req.tenantId, req.body);
  audit(req, 'subscription.change', { targetType: 'tenant', targetId: tenant._id, targetLabel: tenant.name, meta: { from: before, to: req.body.plan, cycle: req.body.billingCycle } });
  res.json({ tenant: tenant.toSummary() });
});

router.post('/cancel', async (req, res) => {
  const tenant = await billing.setCancelAtPeriodEnd(req.tenantId, true);
  audit(req, 'subscription.cancel', { targetType: 'tenant', targetId: tenant._id, targetLabel: tenant.name, meta: { atPeriodEnd: true } });
  res.json({ tenant: tenant.toSummary() });
});

router.post('/resume', async (req, res) => {
  const tenant = await billing.setCancelAtPeriodEnd(req.tenantId, false);
  audit(req, 'subscription.resume', { targetType: 'tenant', targetId: tenant._id, targetLabel: tenant.name });
  res.json({ tenant: tenant.toSummary() });
});

// Stripe-hosted page to update the card / download invoices
router.post('/portal', async (req, res) => res.json(await billing.portalSession(req.tenantId)));

router.get('/payments', async (req, res) => {
  res.json({ payments: await billing.listPayments(req.tenantId) });
});

export default router;
