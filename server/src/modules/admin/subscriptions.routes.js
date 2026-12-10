import { Router } from 'express';
import { z } from 'zod';
import Tenant from '../../models/Tenant.js';
import User from '../../models/User.js';
import SubscriptionPayment from '../../models/SubscriptionPayment.js';
import validate from '../../middleware/validate.js';
import ApiError from '../../utils/ApiError.js';
import { audit } from '../../utils/audit.js';
import { BILLING_CYCLES } from '../../config/plans.js';
import { parsePaging, pageResult, searchRegex, parseSort } from '../../utils/query.js';
import * as billing from '../billing/billing.service.js';
import * as plans from '../billing/plans.service.js';

// /api/admin/subscriptions — every owner's subscription, with Stripe-aware management actions.
const router = Router();
const LIVE = ['active', 'past_due'];

async function loadTenant(id) {
  if (!/^[a-f\d]{24}$/i.test(String(id))) throw ApiError.notFound('Owner not found');
  const tenant = await Tenant.findById(id);
  if (!tenant) throw ApiError.notFound('Owner not found');
  return tenant;
}
const stripeLive = (t) => !!t.subscription?.stripeSubscriptionId && LIVE.includes(t.subscription.status);

async function shape(tenants) {
  const ids = tenants.map((t) => t._id);
  const [owners, payments, allPlans] = await Promise.all([
    User.find({ tenantId: { $in: ids }, role: 'owner' }).select('tenantId firstName lastName email').lean(),
    SubscriptionPayment.aggregate([
      { $match: { tenantId: { $in: ids } } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: '$tenantId', count: { $sum: 1 }, paid: { $sum: { $cond: [{ $eq: ['$status', 'succeeded'] }, '$amount', 0] } }, last: { $first: '$$ROOT' } } },
    ]),
    plans.adminList(),
  ]);
  const ownerBy = new Map(owners.map((o) => [String(o.tenantId), o]));
  const payBy = new Map(payments.map((p) => [String(p._id), p]));
  const planBy = new Map(allPlans.map((p) => [p.code, p]));
  return tenants.map((t) => {
    const s = t.subscription || {};
    const p = payBy.get(String(t._id));
    const plan = planBy.get(s.plan);
    return {
      id: t._id,
      name: t.name,
      status: t.status,
      owner: ownerBy.get(String(t._id)) || null,
      subscription: {
        plan: s.plan, planName: plan?.name || s.planName, billingCycle: s.billingCycle, status: s.status,
        currentPeriodStart: s.currentPeriodStart, currentPeriodEnd: s.currentPeriodEnd, cancelAtPeriodEnd: !!s.cancelAtPeriodEnd,
        complimentary: !!s.complimentary, managedByStripe: !!s.stripeSubscriptionId, stripeStatus: s.stripeStatus,
        price: plan && s.billingCycle ? plan.prices[s.billingCycle] : null,
      },
      payments: { count: p?.count || 0, totalPaid: p?.paid || 0, last: p?.last ? { amount: p.last.amount, status: p.last.status, createdAt: p.last.createdAt } : null },
    };
  });
}

router.get('/', async (req, res) => {
  await billing.expireLapsedSubscriptions({ force: true });
  const paging = parsePaging(req.query);
  const filter = { 'subscription.plan': { $ne: null } };
  if (req.query.status && req.query.status !== 'all') filter['subscription.status'] = req.query.status;
  if (req.query.plan) filter['subscription.plan'] = String(req.query.plan);
  if (req.query.billing === 'stripe') filter['subscription.stripeSubscriptionId'] = { $nin: [null, ''] };
  if (req.query.billing === 'complimentary') filter['subscription.complimentary'] = true;
  const rx = searchRegex(req.query.q);
  if (rx) {
    const ownerTenants = await User.find({ role: 'owner', $or: [{ email: rx }, { firstName: rx }, { lastName: rx }] }).distinct('tenantId');
    filter.$or = [{ name: rx }, { _id: { $in: ownerTenants } }];
  }
  const sort = parseSort(req.query.sort, ['createdAt', 'name', 'subscription.currentPeriodEnd'], { 'subscription.currentPeriodEnd': 1 });
  const [tenants, total, counts, mrr] = await Promise.all([
    Tenant.find(filter).sort(sort).skip(paging.skip).limit(paging.limit),
    Tenant.countDocuments(filter),
    Tenant.aggregate([{ $match: { 'subscription.plan': { $ne: null } } }, { $group: { _id: '$subscription.status', n: { $sum: 1 } } }]),
    mrrSummary(),
  ]);
  res.json({ ...pageResult(await shape(tenants), total, paging), counts: Object.fromEntries(counts.map((c) => [c._id, c.n])), mrr });
});

// Monthly recurring revenue from paid (non-complimentary) live subscriptions
export async function mrrSummary() {
  const [tenants, allPlans] = await Promise.all([
    Tenant.find({ 'subscription.status': { $in: LIVE }, 'subscription.complimentary': { $ne: true } }).select('subscription').lean(),
    plans.adminList(),
  ]);
  const planBy = new Map(allPlans.map((p) => [p.code, p]));
  let total = 0;
  for (const t of tenants) {
    const p = planBy.get(t.subscription.plan);
    const amount = p?.prices?.[t.subscription.billingCycle];
    if (amount) total += t.subscription.billingCycle === 'yearly' ? amount / 12 : amount;
  }
  return Math.round(total);
}

router.get('/:tenantId', async (req, res) => {
  const tenant = await loadTenant(req.params.tenantId);
  const [[row], payments, usage] = await Promise.all([
    shape([tenant]),
    SubscriptionPayment.find({ tenantId: tenant._id }).sort({ createdAt: -1 }).limit(100).lean(),
    plans.usageFor(tenant._id),
  ]);
  res.json({ ...row, usage, paymentHistory: payments });
});

const changeSchema = z.object({
  plan: z.string().trim().toLowerCase().min(1).max(40),
  billingCycle: z.enum(BILLING_CYCLES),
  currentPeriodEnd: z.union([z.null(), z.coerce.date()]).optional(), // complimentary only; null = no end
});

// Upgrade / downgrade. Stripe subscribers are prorated through Stripe; others get a complimentary plan.
router.post('/:tenantId/change-plan', validate(changeSchema), async (req, res) => {
  let tenant = await loadTenant(req.params.tenantId);
  const before = tenant.subscription?.plan;
  if (stripeLive(tenant)) {
    tenant = await billing.changePlan(tenant._id, req.body, { activeOnly: false });
  } else {
    const plan = await plans.requireByCode(req.body.plan);
    if (plans.priceFor(plan, req.body.billingCycle) === null) throw ApiError.badRequest(`${plan.name} is not offered with ${req.body.billingCycle} billing`);
    const now = new Date();
    tenant.subscription = {
      plan: plan.code, planName: plan.name, billingCycle: req.body.billingCycle, status: 'active',
      currentPeriodStart: now, currentPeriodEnd: req.body.currentPeriodEnd ?? null, complimentary: true,
      cancelAtPeriodEnd: false, stripeSubscriptionId: null,
    };
    await tenant.save();
  }
  audit(req, 'subscription.change', { targetType: 'tenant', targetId: tenant._id, targetLabel: tenant.name, meta: { from: before, to: req.body.plan, cycle: req.body.billingCycle, stripe: stripeLive(tenant) } });
  const [row] = await shape([tenant]);
  res.json(row);
});

const cancelSchema = z.object({ immediately: z.boolean().default(false), reason: z.string().trim().max(300).optional() });

router.post('/:tenantId/cancel', validate(cancelSchema), async (req, res) => {
  let tenant = await loadTenant(req.params.tenantId);
  if (!LIVE.includes(tenant.subscription?.status)) throw ApiError.conflict('This subscription is not active');
  if (tenant.subscription.stripeSubscriptionId) {
    tenant = req.body.immediately ? await billing.cancelNow(tenant, { prorate: true }) : await billing.setCancelAtPeriodEnd(tenant._id, true);
  } else {
    tenant.subscription.status = 'canceled';
    tenant.subscription.canceledAt = new Date();
    await tenant.save();
  }
  audit(req, 'subscription.cancel', { targetType: 'tenant', targetId: tenant._id, targetLabel: tenant.name, meta: { immediately: req.body.immediately || !tenant.subscription.stripeSubscriptionId, reason: req.body.reason } });
  const [row] = await shape([tenant]);
  res.json(row);
});

router.post('/:tenantId/resume', async (req, res) => {
  let tenant = await loadTenant(req.params.tenantId);
  if (stripeLive(tenant)) {
    tenant = await billing.setCancelAtPeriodEnd(tenant._id, false);
  } else if (tenant.subscription?.stripeSubscriptionId) {
    throw ApiError.conflict('This Stripe subscription has ended. The owner must subscribe again (or grant a complimentary plan).');
  } else {
    if (!tenant.subscription?.plan) throw ApiError.conflict('Choose a plan first');
    tenant.subscription.status = 'active';
    tenant.subscription.canceledAt = undefined;
    if (tenant.subscription.currentPeriodEnd && tenant.subscription.currentPeriodEnd < new Date()) tenant.subscription.currentPeriodEnd = null;
    await tenant.save();
  }
  audit(req, 'subscription.resume', { targetType: 'tenant', targetId: tenant._id, targetLabel: tenant.name });
  const [row] = await shape([tenant]);
  res.json(row);
});

// Complimentary / legacy subscriptions: set or clear the end date (Stripe renewals are managed by Stripe)
const periodSchema = z.object({ currentPeriodEnd: z.union([z.null(), z.coerce.date()]) });
router.patch('/:tenantId', validate(periodSchema), async (req, res) => {
  const tenant = await loadTenant(req.params.tenantId);
  if (tenant.subscription?.stripeSubscriptionId && LIVE.includes(tenant.subscription.status)) {
    throw ApiError.conflict('Renewal dates of Stripe subscriptions are managed by Stripe');
  }
  tenant.subscription.currentPeriodEnd = req.body.currentPeriodEnd;
  if (tenant.subscription.status === 'expired' && (!req.body.currentPeriodEnd || req.body.currentPeriodEnd > new Date())) tenant.subscription.status = 'active';
  await tenant.save();
  audit(req, 'subscription.period', { targetType: 'tenant', targetId: tenant._id, targetLabel: tenant.name, meta: { currentPeriodEnd: req.body.currentPeriodEnd } });
  const [row] = await shape([tenant]);
  res.json(row);
});

export default router;
