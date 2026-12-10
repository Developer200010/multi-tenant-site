import { Router } from 'express';
import { z } from 'zod';
import * as svc from './owners.service.js';
import validate from '../../middleware/validate.js';
import { audit } from '../../utils/audit.js';
import { TENANT_STATUSES } from '../../models/Tenant.js';
import { BILLING_CYCLES } from '../../config/plans.js';

const router = Router();

import { email, password, name, propertyName, phoneCountry } from '../auth/auth.schemas.js';
import { refinePhone } from '../../utils/phone.js';

// Plan code from the database catalogue (checked in the service); null = no plan
const plan = z.union([z.string().trim().toLowerCase().min(1).max(40), z.literal('')]).nullable().transform((v) => v || null);

const createSchema = z.object({
  firstName: name,
  lastName: name,
  email,
  password,
  phone: z.string().trim().max(30).optional(),
  phoneCountry: phoneCountry.optional(),
  propertyName,
  status: z.enum(TENANT_STATUSES).optional(),
  plan: plan.optional(),
  billingCycle: z.enum(BILLING_CYCLES).default('monthly'),
  language: z.enum(['it', 'en']).optional(),
  notes: z.string().trim().max(2000).optional(),
}).superRefine((d, ctx) => refinePhone(d, ctx, { required: false }));

const updateSchema = z.object({
  firstName: name.optional(),
  lastName: name.optional(),
  email: email.optional(),
  password: z.union([password, z.literal('')]).optional().transform((v) => v || undefined),
  phone: z.string().trim().max(30).optional(),
  phoneCountry: phoneCountry.optional(),
  propertyName: propertyName.optional(),
  status: z.enum(TENANT_STATUSES).optional(),
  plan: plan.optional(),
  billingCycle: z.enum(BILLING_CYCLES).optional(),
  language: z.enum(['it', 'en']).optional(),
  notes: z.string().trim().max(2000).optional(),
}).superRefine((d, ctx) => { if (d.phone) refinePhone(d, ctx, { required: false }); });

const reasonSchema = z.object({ reason: z.string().trim().min(5, 'Give a short reason (min. 5 characters)').max(500) });

const label = (tenant, owner) => `${tenant.name}${owner ? ` (${owner.email})` : ''}`;

router.get('/', async (req, res) => res.json(await svc.list(req.query)));

router.get('/:id', async (req, res) => res.json(await svc.detail(req.params.id)));

router.post('/', validate(createSchema), async (req, res) => {
  const { tenant, owner } = await svc.create(req.body);
  audit(req, 'owner.create', { targetType: 'tenant', targetId: tenant._id, targetLabel: label(tenant, owner), meta: { status: tenant.status, plan: req.body.plan } });
  res.status(201).json(await svc.detail(tenant._id));
});

router.patch('/:id', validate(updateSchema), async (req, res) => {
  const { tenant, owner } = await svc.update(req.params.id, req.body, req.auth.userId);
  const changed = Object.keys(req.body).filter((k) => req.body[k] !== undefined).map((k) => (k === 'password' ? 'password (reset)' : k));
  audit(req, 'owner.update', { targetType: 'tenant', targetId: tenant._id, targetLabel: label(tenant, owner), meta: { changed } });
  res.json(await svc.detail(tenant._id));
});

router.post('/:id/approve', async (req, res) => {
  const tenant = await svc.approve(req.params.id, req.auth.userId);
  audit(req, 'owner.approve', { targetType: 'tenant', targetId: tenant._id, targetLabel: tenant.name });
  res.json(await svc.detail(tenant._id));
});

router.post('/:id/reject', validate(reasonSchema), async (req, res) => {
  const { tenant, refund } = await svc.reject(req.params.id, req.body.reason, req.auth.userId);
  audit(req, 'owner.reject', { targetType: 'tenant', targetId: tenant._id, targetLabel: tenant.name, meta: { reason: req.body.reason, refunded: refund?.amount } });
  res.json(await svc.detail(tenant._id));
});

router.post('/:id/suspend', validate(reasonSchema), async (req, res) => {
  const tenant = await svc.suspend(req.params.id, req.body.reason, req.auth.userId);
  audit(req, 'owner.suspend', { targetType: 'tenant', targetId: tenant._id, targetLabel: tenant.name, meta: { reason: req.body.reason } });
  res.json(await svc.detail(tenant._id));
});

router.post('/:id/reactivate', async (req, res) => {
  const tenant = await svc.reactivate(req.params.id, req.auth.userId);
  audit(req, 'owner.reactivate', { targetType: 'tenant', targetId: tenant._id, targetLabel: tenant.name });
  res.json(await svc.detail(tenant._id));
});

router.delete('/:id', async (req, res) => {
  const { tenant, owner } = await svc.remove(req.params.id);
  audit(req, 'owner.delete', { targetType: 'tenant', targetId: tenant._id, targetLabel: label(tenant, owner) });
  res.status(204).end();
});

export default router;
