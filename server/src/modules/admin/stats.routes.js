import { Router } from 'express';
import Tenant from '../../models/Tenant.js';
import User from '../../models/User.js';
import Property from '../../models/Property.js';
import Storefront from '../../models/Storefront.js';
import SubscriptionPayment from '../../models/SubscriptionPayment.js';
import { PLANS } from '../../config/plans.js';

const router = Router();

// Platform overview for the Super Admin dashboard.
router.get('/', async (req, res) => {
  const since = new Date();
  // Work in UTC so buckets match MongoDB $dateToString (UTC)
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - 29);

  const [
    statusCounts, travellers, propertyCounts, activeSubs, revenueAgg, signupsAgg, pending, recentPayments, storefrontCounts,
  ] = await Promise.all([
    Tenant.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    User.countDocuments({ role: 'guest' }),
    Property.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    Tenant.find({ status: 'active', 'subscription.status': 'active' }).select('subscription').lean(),
    SubscriptionPayment.aggregate([{ $match: { status: 'succeeded' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    Tenant.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, n: { $sum: 1 } } },
    ]),
    Tenant.find({ status: 'pending_review' }).sort({ 'review.submittedAt': 1 }).limit(6).lean(),
    SubscriptionPayment.find().sort({ createdAt: -1 }).limit(6).populate('tenantId', 'name').lean(),
    Storefront.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  const sfCounts = Object.fromEntries(storefrontCounts.map((s) => [s._id, s.n]));

  const owners = Object.fromEntries(statusCounts.map((s) => [s._id, s.n]));
  const props = Object.fromEntries(propertyCounts.map((s) => [s._id, s.n]));

  // MRR: monthly-equivalent value of paid (non-complimentary) active subscriptions
  let mrr = 0;
  const planMix = { starter: 0, professional: 0, premium: 0 };
  for (const t of activeSubs) {
    const { plan, billingCycle, complimentary } = t.subscription;
    if (planMix[plan] !== undefined) planMix[plan] += 1;
    if (!complimentary && PLANS[plan]) mrr += billingCycle === 'yearly' ? PLANS[plan].yearly / 12 : PLANS[plan].monthly;
  }

  const byDay = new Map(signupsAgg.map((d) => [d._id, d.n]));
  const signups = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(since);
    d.setUTCDate(d.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    return { date: key, count: byDay.get(key) || 0 };
  });

  const pendingOwners = await User.find({ tenantId: { $in: pending.map((p) => p._id) }, role: 'owner' }).select('tenantId firstName lastName email').lean();
  const ownerBy = new Map(pendingOwners.map((o) => [String(o.tenantId), o]));

  res.json({
    owners: { total: Object.values(owners).reduce((a, b) => a + b, 0), ...owners },
    travellers,
    properties: { published: props.published || 0, draft: props.draft || 0 },
    storefronts: { published: sfCounts.published || 0, draft: sfCounts.draft || 0 },
    subscriptions: { active: activeSubs.length, mrr: Math.round(mrr), planMix },
    revenueTotal: revenueAgg[0]?.total || 0,
    signups,
    pending: pending.map((t) => ({ id: t._id, name: t.name, submittedAt: t.review?.submittedAt, plan: t.subscription?.plan, owner: ownerBy.get(String(t._id)) })),
    recentPayments: recentPayments.map((p) => ({
      id: p._id, tenant: p.tenantId?.name, amount: p.amount, currency: p.currency, status: p.status, plan: p.plan, createdAt: p.createdAt,
    })),
  });
});

export default router;
