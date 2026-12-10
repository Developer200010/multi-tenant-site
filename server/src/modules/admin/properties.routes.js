import { Router } from 'express';
import { z } from 'zod';
import Property from '../../models/Property.js';
import Tenant from '../../models/Tenant.js';
import Category from '../../models/Category.js';
import Storefront from '../../models/Storefront.js';
import ApiError from '../../utils/ApiError.js';
import validate from '../../middleware/validate.js';
import { audit } from '../../utils/audit.js';
import { searchRegex, parsePaging, pageResult, parseSort } from '../../utils/query.js';

// All listings across tenants, with moderation controls.
const router = Router();

router.get('/', async (req, res) => {
  const paging = parsePaging(req.query);
  const filter = {};
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  if (req.query.hidden === 'true') filter.adminHidden = true;
  if (req.query.featured === 'true') filter.featured = true;
  if (req.query.storefront && /^[a-f\d]{24}$/i.test(req.query.storefront)) filter.storefrontId = req.query.storefront;
  const rx = searchRegex(req.query.q);
  if (rx) filter.$or = [{ name: rx }, { slug: rx }, { 'address.city': rx }];

  const [items, total] = await Promise.all([
    Property.find(filter).sort(parseSort(req.query.sort, ['createdAt', 'name', 'priceFrom', 'publishedAt'])).skip(paging.skip).limit(paging.limit).lean(),
    Property.countDocuments(filter),
  ]);
  const [tenants, cats, sfs] = await Promise.all([
    Tenant.find({ _id: { $in: items.map((p) => p.tenantId) } }).select('name status subscription').lean(),
    Category.find({ _id: { $in: items.flatMap((p) => [p.categoryId, p.subcategoryId]).filter(Boolean) } }).lean(),
    Storefront.find({ _id: { $in: items.map((p) => p.storefrontId).filter(Boolean) } }).select('name slug logo').lean(),
  ]);
  const sfBy = new Map(sfs.map((s) => [String(s._id), { id: s._id, name: s.name, slug: s.slug, logo: s.logo }]));
  const tenantBy = new Map(tenants.map((t) => [String(t._id), t]));
  const catBy = new Map(cats.map((c) => [String(c._id), c]));

  res.json(pageResult(items.map((p) => {
    const t = tenantBy.get(String(p.tenantId));
    const live = p.status === 'published' && !p.adminHidden && t?.status === 'active' && ['active', 'past_due'].includes(t?.subscription?.status);
    return {
      id: p._id, tenantId: p.tenantId, slug: p.slug, name: p.name, status: p.status, live,
      city: p.address?.city, cover: p.photos?.[0]?.url, photoCount: p.photos?.length || 0,
      category: catBy.get(String(p.categoryId))?.name, subcategory: catBy.get(String(p.subcategoryId))?.name,
      priceFrom: p.priceFrom, adminHidden: p.adminHidden, featured: p.featured,
      tenantStatus: t?.status, tenantName: t?.name, updatedAt: p.updatedAt,
      storefront: sfBy.get(String(p.storefrontId)) || null,
    };
  }), total, paging));
});

const moderateSchema = z.object({ adminHidden: z.boolean().optional(), featured: z.boolean().optional() });

router.patch('/:id', validate(moderateSchema), async (req, res) => {
  const p = await Property.findById(req.params.id);
  if (!p) throw ApiError.notFound('Property not found');
  p.set(req.body);
  await p.save();
  const action = req.body.adminHidden !== undefined ? (req.body.adminHidden ? 'property.hide' : 'property.unhide')
    : (req.body.featured ? 'property.feature' : 'property.unfeature');
  audit(req, action, { targetType: 'property', targetId: p._id, targetLabel: p.name });
  res.json({ id: p._id, adminHidden: p.adminHidden, featured: p.featured });
});

export default router;
