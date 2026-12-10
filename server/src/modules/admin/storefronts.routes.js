import { Router } from 'express';
import { z } from 'zod';
import Storefront from '../../models/Storefront.js';
import Property from '../../models/Property.js';
import Tenant from '../../models/Tenant.js';
import User from '../../models/User.js';
import Inquiry from '../../models/Inquiry.js';
import Category from '../../models/Category.js';
import ApiError from '../../utils/ApiError.js';
import validate from '../../middleware/validate.js';
import { audit } from '../../utils/audit.js';
import { searchRegex, parsePaging, pageResult, parseSort } from '../../utils/query.js';
import { checklistFrom, progressOf } from '../storefront/storefront.service.js';

// All storefronts across owners. Super admin drills down: storefront → its properties.
const router = Router();

const isLive = (s, t) => s.status === 'published' && !s.adminHidden && t?.status === 'active' && ['active', 'past_due'].includes(t?.subscription?.status);

router.get('/', async (req, res) => {
  const paging = parsePaging(req.query);
  const filter = {};
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  if (req.query.hidden === 'true') filter.adminHidden = true;
  if (req.query.featured === 'true') filter.featured = true;
  if (req.query.tenant && /^[a-f\d]{24}$/i.test(req.query.tenant)) filter.tenantId = req.query.tenant;
  const rx = searchRegex(req.query.q);
  if (rx) filter.$or = [{ name: rx }, { slug: rx }, { 'location.city': rx }, { 'contact.email': rx }];

  const [items, total] = await Promise.all([
    Storefront.find(filter).sort(parseSort(req.query.sort, ['createdAt', 'name', 'publishedAt'])).skip(paging.skip).limit(paging.limit).lean(),
    Storefront.countDocuments(filter),
  ]);
  const ids = items.map((s) => s._id);
  const [tenants, propCounts, inquiryCounts] = await Promise.all([
    Tenant.find({ _id: { $in: items.map((s) => s.tenantId) } }).select('name status subscription').lean(),
    Property.aggregate([
      { $match: { storefrontId: { $in: ids } } },
      { $group: { _id: '$storefrontId', total: { $sum: 1 }, published: { $sum: { $cond: [{ $eq: ['$status', 'published'] }, 1, 0] } } } },
    ]),
    Inquiry.aggregate([{ $match: { storefrontId: { $in: ids } } }, { $group: { _id: '$storefrontId', n: { $sum: 1 } } }]),
  ]);
  const tenantBy = new Map(tenants.map((t) => [String(t._id), t]));
  const propsBy = new Map(propCounts.map((p) => [String(p._id), p]));
  const inqBy = new Map(inquiryCounts.map((i) => [String(i._id), i.n]));

  res.json(pageResult(items.map((s) => {
    const t = tenantBy.get(String(s.tenantId));
    const p = propsBy.get(String(s._id)) || { total: 0, published: 0 };
    return {
      id: s._id, tenantId: s.tenantId, tenantName: t?.name, slug: s.slug, name: s.name, tagline: s.tagline,
      logo: s.logo, cover: s.slides?.[0]?.url || null, city: s.location?.city, region: s.location?.region,
      status: s.status, live: isLive(s, t), adminHidden: s.adminHidden, featured: s.featured,
      properties: p.total, publishedProperties: p.published, inquiries: inqBy.get(String(s._id)) || 0,
      progress: progressOf(checklistFrom(s)), createdAt: s.createdAt, updatedAt: s.updatedAt,
    };
  }), total, paging));
});

router.get('/:id', async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw ApiError.notFound('Storefront not found');
  const s = await Storefront.findById(req.params.id).lean();
  if (!s) throw ApiError.notFound('Storefront not found');
  const [tenant, owner, properties, inquiries, unread] = await Promise.all([
    Tenant.findById(s.tenantId).lean(),
    User.findOne({ tenantId: s.tenantId, role: 'owner' }).select('firstName lastName email phone').lean(),
    Property.find({ storefrontId: s._id }).sort({ createdAt: 1 }).lean(),
    Inquiry.countDocuments({ storefrontId: s._id }),
    Inquiry.countDocuments({ storefrontId: s._id, read: false }),
  ]);
  const cats = await Category.find({ _id: { $in: properties.flatMap((p) => [p.categoryId, p.subcategoryId]).filter(Boolean) } }).lean();
  const catBy = new Map(cats.map((c) => [String(c._id), c.name]));
  const checklist = checklistFrom(s);

  res.json({
    ...s,
    id: s._id,
    live: isLive(s, tenant),
    checklist,
    progress: progressOf(checklist),
    tenant: tenant && { id: tenant._id, name: tenant.name, status: tenant.status, plan: tenant.subscription?.plan, planName: tenant.subscription?.planName, subscriptionStatus: tenant.subscription?.status },
    owner,
    inquiries: { total: inquiries, unread },
    properties: properties.map((p) => ({
      id: p._id, name: p.name, slug: p.slug, status: p.status, cover: p.photos?.[0]?.url || null, photoCount: p.photos?.length || 0,
      city: p.address?.city, region: p.address?.region, category: catBy.get(String(p.categoryId)), subcategory: catBy.get(String(p.subcategoryId)),
      priceFrom: p.priceFrom, maxGuests: p.maxGuests, starRating: p.starRating, adminHidden: p.adminHidden, featured: p.featured,
      live: p.status === 'published' && !p.adminHidden && tenant?.status === 'active' && ['active', 'past_due'].includes(tenant?.subscription?.status),
      updatedAt: p.updatedAt,
    })),
  });
});

const moderateSchema = z.object({ adminHidden: z.boolean().optional(), featured: z.boolean().optional() });

router.patch('/:id', validate(moderateSchema), async (req, res) => {
  const s = await Storefront.findById(req.params.id);
  if (!s) throw ApiError.notFound('Storefront not found');
  s.set(req.body);
  await s.save();
  const action = req.body.adminHidden !== undefined ? (req.body.adminHidden ? 'storefront.hide' : 'storefront.unhide')
    : (req.body.featured ? 'storefront.feature' : 'storefront.unfeature');
  audit(req, action, { targetType: 'storefront', targetId: s._id, targetLabel: s.name });
  res.json({ id: s._id, adminHidden: s.adminHidden, featured: s.featured });
});

export default router;
