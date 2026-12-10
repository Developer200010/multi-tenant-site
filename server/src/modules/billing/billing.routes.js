import { Router } from 'express';
import { z } from 'zod';
import * as billing from './billing.service.js';
import validate from '../../middleware/validate.js';
import { authenticate, requireRole, tenantScope } from '../../middleware/auth.js';
import { PLAN_IDS, BILLING_CYCLES } from '../../config/plans.js';

const router = Router();

const checkoutSchema = z.object({
  plan: z.enum(PLAN_IDS),
  billingCycle: z.enum(BILLING_CYCLES),
  card: z.object({
    name: z.string().trim().min(2, 'Enter the name on the card').max(100),
    number: z.string().trim().regex(/^[\d ]{12,23}$/, 'Card number is invalid'),
    expMonth: z.coerce.number().int().min(1).max(12),
    expYear: z.coerce.number().int().min(2000).max(2100),
    cvc: z.string().trim().regex(/^\d{3,4}$/, 'CVC is invalid'),
  }),
});

// Public: plan catalogue (pricing page + onboarding)
router.get('/plans', (req, res) => res.json(billing.listPlans()));

router.use(authenticate, requireRole('owner'), tenantScope);

router.post('/checkout', validate(checkoutSchema), async (req, res) => {
  const { tenant, payment } = await billing.checkout({
    tenantId: req.tenantId,
    userId: req.auth.userId,
    ...req.body,
  });
  res.status(201).json({
    tenant: tenant.toSummary(),
    payment: { reference: payment.reference, amount: payment.amount, currency: payment.currency, card: payment.card },
  });
});

router.get('/payments', async (req, res) => {
  res.json({ payments: await billing.listPayments(req.tenantId) });
});

export default router;
