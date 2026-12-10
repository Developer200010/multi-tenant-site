import Storefront from '../../models/Storefront.js';
import Property from '../../models/Property.js';
import Inquiry from '../../models/Inquiry.js';
import ApiError from '../../utils/ApiError.js';
import slugify, { uniqueSlug } from '../../utils/slugify.js';
import { saveFile, removeFile, removeFolder } from '../../utils/storage.js';
import * as plans from '../billing/plans.service.js';

export const MAX_SLIDES = 10;
export const MIN_ABOUT = 60;

// Paths the guest site already uses — a storefront handle can't take them.
const RESERVED = new Set(['new', 'admin', 'api', 'search', 'login', 'signup', 'owner', 'super-admin', 'storefronts', 'p', 's']);

export const folderOf = (sf) => `tenants/${sf.tenantId}/storefronts/${sf._id}`;

export async function findForTenant(tenantId, storefrontId) {
  if (!/^[a-f\d]{24}$/i.test(String(storefrontId))) throw ApiError.notFound('Storefront not found');
  const sf = await Storefront.findOne({ _id: storefrontId, tenantId });
  if (!sf) throw ApiError.notFound('Storefront not found');
  return sf;
}

// ——— Publish requirements ———
export function checklistFrom(sf) {
  return [
    { key: 'basics', done: !!sf.name },
    { key: 'about', done: (sf.about || '').length >= MIN_ABOUT },
    { key: 'location', done: !!sf.location?.city },
    { key: 'contact', done: !!(sf.contact?.email || sf.contact?.phone || sf.contact?.whatsapp) },
    { key: 'slides', done: (sf.slides?.length || 0) >= 1 },
  ];
}
export const progressOf = (checks) => Math.round((checks.filter((c) => c.done).length / checks.length) * 100);

// Shape returned to the owner panel
export async function toOwnerJson(sf) {
  const obj = sf.toObject ? sf.toObject() : sf;
  const [properties, unread] = await Promise.all([
    Property.find({ storefrontId: obj._id }).select('name slug status photos address priceFrom setupCompletedAt').sort({ createdAt: 1 }).lean(),
    Inquiry.countDocuments({ storefrontId: obj._id, read: false }),
  ]);
  const checklist = checklistFrom(obj);
  return {
    ...obj,
    id: obj._id,
    checklist,
    progress: progressOf(checklist),
    unreadInquiries: unread,
    properties: properties.map((p) => ({
      id: p._id, name: p.name, slug: p.slug, status: p.status, cover: p.photos?.[0]?.url || null,
      city: p.address?.city || '', priceFrom: p.priceFrom, setupComplete: !!p.setupCompletedAt,
    })),
  };
}

// Owner's storefront cards (with property counts)
export async function listForTenant(tenantId) {
  const sfs = await Storefront.find({ tenantId }).sort({ createdAt: 1 }).lean();
  const ids = sfs.map((s) => s._id);
  const [props, unread, unassigned] = await Promise.all([
    Property.aggregate([
      { $match: { storefrontId: { $in: ids } } },
      { $group: { _id: '$storefrontId', total: { $sum: 1 }, published: { $sum: { $cond: [{ $eq: ['$status', 'published'] }, 1, 0] } }, priceFrom: { $min: { $cond: [{ $gt: ['$priceFrom', 0] }, '$priceFrom', null] } } } },
    ]),
    Inquiry.aggregate([{ $match: { storefrontId: { $in: ids }, read: false } }, { $group: { _id: '$storefrontId', n: { $sum: 1 } } }]),
    Property.countDocuments({ tenantId, storefrontId: null }),
  ]);
  const propsBy = new Map(props.map((p) => [String(p._id), p]));
  const unreadBy = new Map(unread.map((u) => [String(u._id), u.n]));
  return {
    unassignedProperties: unassigned,
    items: sfs.map((s) => {
      const p = propsBy.get(String(s._id)) || { total: 0, published: 0, priceFrom: null };
      const checklist = checklistFrom(s);
      return {
        id: s._id, slug: s.slug, name: s.name, tagline: s.tagline, logo: s.logo, accentColor: s.accentColor,
        cover: s.slides?.[0]?.url || null, slides: s.slides?.length || 0, city: s.location?.city || '', region: s.location?.region || '',
        status: s.status, adminHidden: s.adminHidden, featured: s.featured, publishedAt: s.publishedAt, updatedAt: s.updatedAt,
        properties: { total: p.total, published: p.published }, priceFrom: p.priceFrom || 0,
        unreadInquiries: unreadBy.get(String(s._id)) || 0, progress: progressOf(checklist), checklist,
      };
    }),
  };
}

// ——— Create / update ———
async function assertSlugFree(slug, exceptId) {
  if (RESERVED.has(slug)) throw ApiError.badRequest('This web address is reserved', { slug: 'This web address is reserved' });
  const taken = await Storefront.exists({ slug, _id: { $ne: exceptId } });
  if (taken) throw ApiError.badRequest('This web address is already taken', { slug: 'This web address is already taken' });
}

export async function create(tenant, data) {
  await plans.assertWithinLimit(tenant, 'storefronts');
  let slug;
  if (data.slug) {
    slug = slugify(data.slug);
    await assertSlugFree(slug);
  } else {
    slug = await uniqueSlug(Storefront, data.name);
    if (RESERVED.has(slug)) slug = await uniqueSlug(Storefront, `${data.name} stays`);
  }
  const sf = new Storefront({ tenantId: tenant._id, name: data.name, slug });
  const saved = await update(sf, { ...data, slug: undefined });
  // Two requests racing past the limit check: the later one is rolled back.
  const { storefronts: max } = await plans.limitsFor(tenant);
  if (max !== null && await Storefront.countDocuments({ tenantId: tenant._id, _id: { $lte: saved._id } }) > max) {
    await Storefront.deleteOne({ _id: saved._id });
    await plans.assertWithinLimit(tenant, 'storefronts');
  }
  return saved;
}

// Merges nested objects (location, contact, socials) instead of replacing them.
export async function update(sf, data) {
  if (data.slug !== undefined && data.slug !== sf.slug) {
    const slug = slugify(data.slug);
    await assertSlugFree(slug, sf._id);
    data.slug = slug;
  }
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [sub, subValue] of Object.entries(value)) if (subValue !== undefined) sf.set(`${key}.${sub}`, subValue);
    } else {
      sf.set(key, value);
    }
  }
  await sf.save();
  await enforcePublishable(sf);
  return sf;
}

export async function remove(sf) {
  const count = await Property.countDocuments({ storefrontId: sf._id });
  if (count) {
    throw new ApiError(409, 'Move or delete this storefront\'s properties first', { code: 'STOREFRONT_NOT_EMPTY', count });
  }
  await Inquiry.deleteMany({ storefrontId: sf._id });
  await removeFolder(folderOf(sf));
  await sf.deleteOne();
}

// ——— Carousel slides ———
export async function addSlides(sf, files) {
  if (!files?.length) throw ApiError.badRequest('No images uploaded');
  if (sf.slides.length + files.length > MAX_SLIDES) throw ApiError.badRequest(`Up to ${MAX_SLIDES} carousel images`);
  for (const file of files) sf.slides.push({ url: await saveFile(file, `${folderOf(sf)}/slides`) });
  await sf.save();
  return sf;
}

export async function updateSlide(sf, slideId, data) {
  const slide = sf.slides.id(slideId);
  if (!slide) throw ApiError.notFound('Image not found');
  slide.set(data);
  await sf.save();
  return sf;
}

export async function reorderSlides(sf, order) {
  const byId = new Map(sf.slides.map((s) => [String(s._id), s]));
  if (order.length !== byId.size || order.some((id) => !byId.has(id))) {
    throw ApiError.badRequest('Order must contain every image exactly once');
  }
  sf.slides = order.map((id) => byId.get(id));
  await sf.save();
  return sf;
}

export async function removeSlide(sf, slideId) {
  const slide = sf.slides.id(slideId);
  if (!slide) throw ApiError.notFound('Image not found');
  await removeFile(slide.url);
  slide.deleteOne();
  await sf.save();
  await enforcePublishable(sf);
  return sf;
}

// ——— Logo ———
export async function setLogo(sf, file) {
  if (!file) throw ApiError.badRequest('No image uploaded');
  const old = sf.logo;
  sf.logo = await saveFile(file, folderOf(sf));
  await sf.save();
  if (old) await removeFile(old).catch(() => {});
  return sf;
}

export async function removeLogo(sf) {
  if (sf.logo) await removeFile(sf.logo).catch(() => {});
  sf.logo = null;
  await sf.save();
  return sf;
}

// ——— Publishing ———
export async function publish(sf) {
  const missing = checklistFrom(sf).filter((c) => !c.done).map((c) => c.key);
  if (missing.length) throw ApiError.badRequest('Complete your storefront before publishing', { code: 'INCOMPLETE', missing });
  sf.status = 'published';
  sf.publishedAt ??= new Date();
  await sf.save();
  return sf;
}

export async function unpublish(sf) {
  sf.status = 'draft';
  await sf.save();
  return sf;
}

async function enforcePublishable(sf) {
  if (sf.status !== 'published') return;
  if (checklistFrom(sf).some((c) => !c.done)) {
    sf.status = 'draft';
    await sf.save();
  }
}

// ——— Properties ———
// Resolves the storefront a property should belong to; defaults to the owner's first storefront.
export async function resolveForProperty(tenantId, storefrontId) {
  if (storefrontId) return findForTenant(tenantId, storefrontId);
  const first = await Storefront.findOne({ tenantId }).sort({ createdAt: 1 });
  if (!first) {
    throw new ApiError(400, 'Create your storefront before adding a property', { code: 'STOREFRONT_REQUIRED', storefrontId: 'Create a storefront first' });
  }
  return first;
}

// ——— Inquiries ———
export async function listInquiries(sf, query = {}) {
  const filter = { storefrontId: sf._id };
  if (query.unread === 'true') filter.read = false;
  const items = await Inquiry.find(filter).sort({ createdAt: -1 }).limit(200).populate('propertyId', 'name slug').lean();
  return items.map((i) => ({ ...i, id: i._id, property: i.propertyId ? { name: i.propertyId.name, slug: i.propertyId.slug } : null, propertyId: undefined, ip: undefined }));
}

export async function markInquiry(sf, inquiryId, read) {
  const inq = await Inquiry.findOneAndUpdate({ _id: inquiryId, storefrontId: sf._id }, { read }, { returnDocument: 'after' });
  if (!inq) throw ApiError.notFound('Message not found');
  return inq;
}

export async function deleteInquiry(sf, inquiryId) {
  const inq = await Inquiry.findOneAndDelete({ _id: inquiryId, storefrontId: sf._id });
  if (!inq) throw ApiError.notFound('Message not found');
}
