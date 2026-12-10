import { Router } from 'express';
import { z } from 'zod';
import Category from '../../models/Category.js';
import Property from '../../models/Property.js';
import ApiError from '../../utils/ApiError.js';
import validate from '../../middleware/validate.js';
import { audit } from '../../utils/audit.js';
import { uniqueSlug } from '../../utils/slugify.js';

// Property types (with sub-categories) and landing-page themes.
const router = Router();

router.get('/', async (req, res) => {
  const cats = await Category.find().sort({ sortOrder: 1, createdAt: 1 }).lean();
  const usage = await Property.aggregate([
    { $project: { ids: { $concatArrays: [['$categoryId', '$subcategoryId'], { $ifNull: ['$themeIds', []] }] } } },
    { $unwind: '$ids' },
    { $group: { _id: '$ids', n: { $sum: 1 } } },
  ]);
  const used = new Map(usage.map((u) => [String(u._id), u.n]));
  const shape = (c) => ({ id: c._id, group: c.group, parentId: c.parentId, slug: c.slug, name: c.name, icon: c.icon, sortOrder: c.sortOrder, active: c.active, usage: used.get(String(c._id)) || 0 });

  res.json({
    types: cats.filter((c) => c.group === 'type' && !c.parentId).map((c) => ({
      ...shape(c), children: cats.filter((s) => String(s.parentId) === String(c._id)).map(shape),
    })),
    themes: cats.filter((c) => c.group === 'theme').map(shape),
  });
});

const base = {
  name: z.object({ it: z.string().trim().min(1).max(60), en: z.string().trim().min(1).max(60) }),
  icon: z.string().trim().max(40).optional(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
  active: z.boolean().optional(),
};
const createSchema = z.object({
  ...base,
  group: z.enum(['type', 'theme']),
  parentId: z.string().regex(/^[a-f\d]{24}$/i).nullable().optional(),
});
const updateSchema = z.object(base).partial();

router.post('/', validate(createSchema), async (req, res) => {
  const { group, parentId } = req.body;
  if (parentId) {
    const parent = await Category.findById(parentId);
    if (!parent || parent.group !== 'type' || parent.parentId) throw ApiError.badRequest('Sub-categories can only be added to a top-level property type');
    if (group !== 'type') throw ApiError.badRequest('Themes cannot have a parent');
  }
  const count = await Category.countDocuments({ group, parentId: parentId || null });
  const cat = await Category.create({
    ...req.body, parentId: parentId || null, sortOrder: req.body.sortOrder ?? count,
    slug: await uniqueSlug(Category, req.body.name.en),
  });
  audit(req, 'category.create', { targetType: 'category', targetId: cat._id, targetLabel: cat.name.en });
  res.status(201).json(cat);
});

router.patch('/:id', validate(updateSchema), async (req, res) => {
  const cat = await Category.findById(req.params.id);
  if (!cat) throw ApiError.notFound('Category not found');
  cat.set(req.body);
  await cat.save();
  audit(req, 'category.update', { targetType: 'category', targetId: cat._id, targetLabel: cat.name.en });
  res.json(cat);
});

router.delete('/:id', async (req, res) => {
  const cat = await Category.findById(req.params.id);
  if (!cat) throw ApiError.notFound('Category not found');
  if (await Category.exists({ parentId: cat._id })) throw ApiError.conflict('Delete its sub-categories first');
  const inUse = await Property.exists({ $or: [{ categoryId: cat._id }, { subcategoryId: cat._id }, { themeIds: cat._id }] });
  if (inUse) throw ApiError.conflict('This category is used by properties. Deactivate it instead.');
  await cat.deleteOne();
  audit(req, 'category.delete', { targetType: 'category', targetId: cat._id, targetLabel: cat.name.en });
  res.status(204).end();
});

export default router;
