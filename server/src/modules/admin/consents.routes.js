import { Router } from 'express';
import LegalEvent from '../../models/LegalEvent.js';
import User from '../../models/User.js';
import Tenant from '../../models/Tenant.js';
import { LEGAL_DOCS } from '../../config/legal.js';
import { parsePaging, pageResult, searchRegex } from '../../utils/query.js';

// Terms / Privacy views and acceptances.
const router = Router();

router.get('/', async (req, res) => {
  const paging = parsePaging(req.query, { defaultLimit: 25 });
  const filter = {};
  if (['view', 'accept'].includes(req.query.type)) filter.type = req.query.type;
  if (['terms', 'privacy'].includes(req.query.doc)) filter.doc = req.query.doc;
  const rx = searchRegex(req.query.q);
  if (rx) {
    const ids = await User.find({ $or: [{ email: rx }, { firstName: rx }, { lastName: rx }] }).distinct('_id');
    filter.userId = { $in: ids };
  }

  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const [items, total, byType, recent, usersTotal, usersAccepted] = await Promise.all([
    LegalEvent.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit)
      .populate('userId', 'firstName lastName email role tenantId').lean(),
    LegalEvent.countDocuments(filter),
    LegalEvent.aggregate([{ $group: { _id: { type: '$type', doc: '$doc' }, n: { $sum: 1 } } }]),
    LegalEvent.aggregate([{ $match: { type: 'view', createdAt: { $gte: since } } }, { $group: { _id: null, n: { $sum: 1 }, visitors: { $addToSet: '$visitorId' } } }]),
    User.countDocuments({ role: { $in: ['owner', 'guest'] } }),
    User.countDocuments({ role: { $in: ['owner', 'guest'] }, 'legal.termsVersion': LEGAL_DOCS.terms.version }),
  ]);

  const tenantIds = items.map((e) => e.userId?.tenantId).filter(Boolean);
  const tenants = new Map((await Tenant.find({ _id: { $in: tenantIds } }).select('name').lean()).map((t) => [String(t._id), t]));
  const count = (type, doc) => byType.find((b) => b._id.type === type && b._id.doc === doc)?.n || 0;

  res.json({
    ...pageResult(items.map((e) => ({
      id: e._id, type: e.type, doc: e.doc, version: e.version, source: e.source, ip: e.ip,
      userAgent: e.userAgent, createdAt: e.createdAt, visitorId: e.visitorId,
      user: e.userId && {
        id: e.userId._id, name: `${e.userId.firstName} ${e.userId.lastName}`, email: e.userId.email, role: e.userId.role,
        tenant: e.userId.tenantId && tenants.get(String(e.userId.tenantId)) ? { id: e.userId.tenantId, name: tenants.get(String(e.userId.tenantId)).name } : null,
      },
    })), total, paging),
    stats: {
      termsViews: count('view', 'terms'),
      privacyViews: count('view', 'privacy'),
      acceptances: count('accept', 'terms'),
      views30d: recent[0]?.n || 0,
      visitors30d: recent[0]?.visitors.filter(Boolean).length || 0,
      usersTotal,
      usersAccepted,
      versions: LEGAL_DOCS,
    },
  });
});

export default router;
