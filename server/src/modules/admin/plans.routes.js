import { Router } from 'express';
import { z } from 'zod';
import * as plans from '../billing/plans.service.js';
import validate from '../../middleware/validate.js';
import { audit } from '../../utils/audit.js';

// /api/admin/plans — subscription plan catalogue (Super Admin)
const router = Router();

const price = z.union([z.null(), z.coerce.number().int().min(0).max(10_000_000)]); // null first: coerce would turn null into 0
const limit = z.union([z.null(), z.coerce.number().int().min(0).max(100_000)]); // null = unlimited

const planBody = {
  name: z.string().trim().min(2, 'Enter a plan name').max(60),
  description: z.string().trim().max(300).default(''),
  prices: z.object({ monthly: price, yearly: price }),
  limits: z.object({ storefronts: limit, properties: limit, rooms: limit }),
  features: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  popular: z.boolean().default(false),
  active: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
};

const createSchema = z.object({
  code: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,40}$/, 'Use 2–40 lowercase letters, numbers or dashes'),
  ...planBody,
});
const updateSchema = z.object({
  name: planBody.name.optional(),
  description: z.string().trim().max(300).optional(),
  prices: z.object({ monthly: price.optional(), yearly: price.optional() }).optional(),
  limits: z.object({ storefronts: limit.optional(), properties: limit.optional(), rooms: limit.optional() }).optional(),
  features: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  popular: z.boolean().optional(),
  active: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
});

router.get('/', async (req, res) => res.json({ items: await plans.adminList() }));

router.post('/', validate(createSchema), async (req, res) => {
  const plan = await plans.create(req.body);
  audit(req, 'plan.create', { targetType: 'plan', targetId: plan._id, targetLabel: plan.name, meta: { code: plan.code, prices: req.body.prices, limits: req.body.limits } });
  res.status(201).json({ plan: plan.toPublic() });
});

router.patch('/:id', validate(updateSchema), async (req, res) => {
  const plan = await plans.update(req.params.id, req.body);
  const action = req.body.active === false ? 'plan.deactivate' : req.body.active === true && Object.keys(req.body).length === 1 ? 'plan.activate' : 'plan.update';
  audit(req, action, { targetType: 'plan', targetId: plan._id, targetLabel: plan.name, meta: { changed: Object.keys(req.body) } });
  res.json({ plan: plan.toPublic() });
});

router.delete('/:id', async (req, res) => {
  const plan = await plans.remove(req.params.id);
  audit(req, 'plan.delete', { targetType: 'plan', targetId: plan._id, targetLabel: plan.name, meta: { code: plan.code } });
  res.status(204).end();
});

export default router;
