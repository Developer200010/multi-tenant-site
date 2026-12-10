import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import SubscriptionPayment from '../../models/SubscriptionPayment.js';
import AuditLog from '../../models/AuditLog.js';
import { parsePaging, pageResult, searchRegex } from '../../utils/query.js';
import ownersRoutes from './owners.routes.js';
import statsRoutes from './stats.routes.js';
import travellersRoutes from './travellers.routes.js';
import propertiesRoutes from './properties.routes.js';
import storefrontsRoutes from './storefronts.routes.js';
import categoriesRoutes from './categories.routes.js';
import consentsRoutes from './consents.routes.js';
import bookingsRoutes from './bookings.routes.js';
import plansRoutes from './plans.routes.js';
import subscriptionsRoutes from './subscriptions.routes.js';

// Everything under /api/admin is Super Admin only.
const router = Router();
router.use(authenticate, requireRole('superadmin'));

router.use('/stats', statsRoutes);
router.use('/owners', ownersRoutes);
router.use('/travellers', travellersRoutes);
router.use('/storefronts', storefrontsRoutes);
router.use('/properties', propertiesRoutes);
router.use('/categories', categoriesRoutes);
router.use('/consents', consentsRoutes);
router.use('/bookings', bookingsRoutes);
router.use('/plans', plansRoutes);
router.use('/subscriptions', subscriptionsRoutes);

router.get('/payments', async (req, res) => {
  const paging = parsePaging(req.query);
  const filter = {};
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  const [items, total, totals] = await Promise.all([
    SubscriptionPayment.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).populate('tenantId', 'name').lean(),
    SubscriptionPayment.countDocuments(filter),
    SubscriptionPayment.aggregate([{ $group: { _id: '$status', amount: { $sum: '$amount' }, n: { $sum: 1 } } }]),
  ]);
  res.json({
    ...pageResult(items.map((p) => ({ ...p, tenant: p.tenantId && { id: p.tenantId._id, name: p.tenantId.name }, tenantId: undefined })), total, paging),
    totals: Object.fromEntries(totals.map((t) => [t._id, { amount: t.amount, count: t.n }])),
  });
});

router.get('/audit', async (req, res) => {
  const paging = parsePaging(req.query, { defaultLimit: 30 });
  const filter = {};
  const rx = searchRegex(req.query.q);
  if (rx) filter.$or = [{ action: rx }, { actorEmail: rx }, { targetLabel: rx }];
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
    AuditLog.countDocuments(filter),
  ]);
  res.json(pageResult(items, total, paging));
});

export default router;
