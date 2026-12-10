import Property from '../../models/Property.js';
import Room from '../../models/Room.js';
import Tenant from '../../models/Tenant.js';
import Category from '../../models/Category.js';
import Storefront from '../../models/Storefront.js';
import Inquiry from '../../models/Inquiry.js';
import ApiError from '../../utils/ApiError.js';
import { AMENITY_GROUPS } from '../../config/amenities.js';
import { escapeRegex, parsePaging, pageResult } from '../../utils/query.js';
import { ACCESS_STATUSES } from '../../models/Tenant.js';
import { expireLapsedSubscriptions } from '../billing/billing.service.js';
import { stripeEnabled } from '../../config/stripe.js';

// Categories tree + themes + amenities: everything filters/forms need.
export async function meta() {
  const cats = await Category.find({ active: true }).sort({ sortOrder: 1, createdAt: 1 }).lean();
  const shape = (c) => ({ id: c._id, slug: c.slug, name: c.name, icon: c.icon });
  const types = cats
    .filter((c) => c.group === 'type' && !c.parentId)
    .map((c) => ({ ...shape(c), children: cats.filter((s) => String(s.parentId) === String(c._id)).map(shape) }));
  const themes = cats.filter((c) => c.group === 'theme').map(shape);
  return { types, themes, amenityGroups: AMENITY_GROUPS };
}

// A property is visible to the public when: published, not hidden by admin,
// and its owner account is approved with an active plan.
async function liveTenantIds() {
  await expireLapsedSubscriptions();
  return Tenant.find({ status: 'active', 'subscription.status': { $in: ACCESS_STATUSES } }).distinct('_id');
}
const tenantLiveCheck = (t) => t?.status === 'active' && ACCESS_STATUSES.includes(t?.subscription?.status);

async function categoryMap() {
  const cats = await Category.find().lean();
  return new Map(cats.map((c) => [String(c._id), c]));
}

function card(p, cats, sfs) {
  const sf = sfs?.get(String(p.storefrontId));
  const cat = cats.get(String(p.categoryId));
  const sub = cats.get(String(p.subcategoryId));
  return {
    id: p._id,
    slug: p.slug,
    name: p.name,
    tagline: p.tagline,
    city: p.address?.city,
    region: p.address?.region,
    cover: p.photos?.[0]?.url || null,
    photos: (p.photos || []).slice(0, 5).map((ph) => ph.url),
    category: cat ? { slug: cat.slug, name: cat.name } : null,
    subcategory: sub ? { slug: sub.slug, name: sub.name } : null,
    themes: (p.themeIds || []).map((id) => cats.get(String(id))?.slug).filter(Boolean),
    starRating: p.starRating,
    priceFrom: p.priceFrom,
    compareAtFrom: p.compareAtFrom,
    maxGuests: p.maxGuests,
    rating: p.rating,
    amenities: (p.amenities || []).slice(0, 6),
    featured: p.featured,
    storefront: sf ? { slug: sf.slug, name: sf.name, logo: sf.logo } : null,
  };
}

// Live storefronts only: a property shows "by <storefront>" when its storefront is public.
async function liveStorefrontMap(ids) {
  const list = await Storefront.find({ _id: { $in: ids.filter(Boolean) }, status: 'published', adminHidden: false }).select('slug name logo').lean();
  return new Map(list.map((s) => [String(s._id), s]));
}

const SORTS = {
  recommended: { featured: -1, 'rating.average': -1, publishedAt: -1 },
  priceAsc: { priceFrom: 1 },
  priceDesc: { priceFrom: -1 },
  rating: { 'rating.average': -1 },
  newest: { publishedAt: -1 },
};

export async function search(query) {
  const paging = parsePaging(query, { defaultLimit: 12, maxLimit: 48 });
  const filter = { status: 'published', adminHidden: false, tenantId: { $in: await liveTenantIds() } };

  if (query.where) {
    const rx = new RegExp(escapeRegex(String(query.where).trim()), 'i');
    filter.$or = [{ name: rx }, { 'address.city': rx }, { 'address.region': rx }];
  }
  const slugs = (v) => String(v).split(',').map((s) => s.trim()).filter(Boolean);
  if (query.type) {
    const ids = await Category.find({ slug: { $in: slugs(query.type) }, group: 'type' }).distinct('_id');
    filter.$and = [...(filter.$and || []), { $or: [{ categoryId: { $in: ids } }, { subcategoryId: { $in: ids } }] }];
  }
  if (query.theme) {
    const ids = await Category.find({ slug: { $in: slugs(query.theme) }, group: 'theme' }).distinct('_id');
    filter.themeIds = { $in: ids };
  }
  if (query.amenities) filter.amenities = { $all: slugs(query.amenities) };
  if (query.guests) filter.maxGuests = { $gte: Number(query.guests) || 1 };
  if (query.stars) filter.starRating = { $gte: Number(query.stars) || 0 };
  if (query.minPrice || query.maxPrice) {
    filter.priceFrom = { $gt: 0 };
    if (query.minPrice) filter.priceFrom.$gte = Number(query.minPrice) * 100;
    if (query.maxPrice) filter.priceFrom.$lte = Number(query.maxPrice) * 100;
  }
  if (query.featured === 'true') filter.featured = true;
  if (query.storefront) {
    const sf = await Storefront.findOne({ slug: String(query.storefront).toLowerCase() }).select('_id').lean();
    filter.storefrontId = sf ? sf._id : null;
    if (!sf) return pageResult([], 0, paging);
  }
  if (query.city) filter['address.city'] = new RegExp(`^${escapeRegex(String(query.city).trim())}$`, 'i');

  const [items, total, cats] = await Promise.all([
    Property.find(filter).sort(SORTS[query.sort] || SORTS.recommended).skip(paging.skip).limit(paging.limit).lean(),
    Property.countDocuments(filter),
    categoryMap(),
  ]);
  const sfs = await liveStorefrontMap(items.map((p) => p.storefrontId));
  return pageResult(items.map((p) => card(p, cats, sfs)), total, paging);
}

// Full property page. Owners (and super admins) may preview a listing that isn't live yet.
export async function detail(slug, auth) {
  const property = await Property.findOne({ slug: String(slug).toLowerCase() }).lean();
  if (!property) return null;

  const tenant = await Tenant.findById(property.tenantId).lean();
  const live = property.status === 'published' && !property.adminHidden && tenantLiveCheck(tenant);
  const canPreview = auth && (auth.role === 'superadmin' || String(auth.tenantId) === String(property.tenantId));
  if (!live && !canPreview) return null;

  const [rooms, cats, sf] = await Promise.all([
    Room.find({ propertyId: property._id, active: true }).sort({ sortOrder: 1, basePrice: 1 }).lean(),
    categoryMap(),
    property.storefrontId ? Storefront.findById(property.storefrontId).lean() : null,
  ]);
  const sfLive = sf && sf.status === 'published' && !sf.adminHidden;

  return {
    preview: !live,
    property: {
      ...card(property, cats, null),
      description: property.description,
      photos: property.photos.map((p) => ({ url: p.url, caption: p.caption })),
      address: property.address,
      contact: property.contact,
      checkIn: property.checkIn,
      checkOut: property.checkOut,
      policies: property.policies,
      houseRules: property.houseRules,
      languages: property.languages,
      amenities: property.amenities,
      themeNames: (property.themeIds || []).map((id) => cats.get(String(id))).filter(Boolean).map((c) => ({ slug: c.slug, name: c.name, icon: c.icon })),
      hostSince: tenant?.createdAt,
      booking: {
        paymentMode: property.booking?.paymentMode === 'online' && stripeEnabled() ? 'online' : 'property',
        instantBook: property.booking?.instantBook !== false,
        bookable: live,
      },
    },
    storefront: sf && (sfLive || canPreview) ? {
      slug: sf.slug, name: sf.name, logo: sf.logo, tagline: sf.tagline, city: sf.location?.city, accentColor: sf.accentColor,
      live: !!sfLive, contact: sf.contact, establishedYear: sf.establishedYear,
    } : null,
    rooms: rooms.map((r) => ({
      id: r._id, name: r.name, type: r.type, description: r.description, maxGuests: r.maxGuests,
      beds: r.beds, sizeSqm: r.sizeSqm, basePrice: r.basePrice, compareAtPrice: r.compareAtPrice,
      amenities: r.amenities, photos: r.photos.map((p) => p.url),
    })),
  };
}

// ——— Storefronts ———
const liveProps = (tenantIds) => ({ status: 'published', adminHidden: false, tenantId: { $in: tenantIds } });

// Per-storefront numbers from its live properties
async function storefrontStats(storefrontIds, tenantIds) {
  const rows = await Property.aggregate([
    { $match: { ...liveProps(tenantIds), storefrontId: { $in: storefrontIds } } },
    {
      $group: {
        _id: '$storefrontId',
        properties: { $sum: 1 },
        priceFrom: { $min: { $cond: [{ $gt: ['$priceFrom', 0] }, '$priceFrom', null] } },
        rating: { $avg: { $cond: [{ $gt: ['$rating.average', 0] }, '$rating.average', null] } },
        reviews: { $sum: '$rating.count' },
        cities: { $addToSet: '$address.city' },
        covers: { $push: { $arrayElemAt: ['$photos.url', 0] } },
      },
    },
  ]);
  return new Map(rows.map((r) => [String(r._id), r]));
}

function storefrontCard(sf, st = {}) {
  return {
    id: sf._id,
    slug: sf.slug,
    name: sf.name,
    tagline: sf.tagline,
    logo: sf.logo,
    accentColor: sf.accentColor,
    cover: sf.slides?.[0]?.url || st.covers?.find(Boolean) || null,
    city: sf.location?.city,
    region: sf.location?.region,
    featured: sf.featured,
    establishedYear: sf.establishedYear,
    properties: st.properties || 0,
    priceFrom: st.priceFrom || 0,
    rating: st.rating ? Math.round(st.rating * 100) / 100 : 0,
    reviews: st.reviews || 0,
  };
}

const SF_SORTS = {
  recommended: { featured: -1, publishedAt: -1 },
  newest: { publishedAt: -1 },
  name: { name: 1 },
};

export async function storefronts(query) {
  const paging = parsePaging(query, { defaultLimit: 12, maxLimit: 48 });
  const tenantIds = await liveTenantIds();
  const filter = { status: 'published', adminHidden: false, tenantId: { $in: tenantIds } };
  if (query.where) {
    const rx = new RegExp(escapeRegex(String(query.where).trim()), 'i');
    filter.$or = [{ name: rx }, { tagline: rx }, { 'location.city': rx }, { 'location.region': rx }];
  }
  if (query.featured === 'true') filter.featured = true;
  const [items, total] = await Promise.all([
    Storefront.find(filter).sort(SF_SORTS[query.sort] || SF_SORTS.recommended).skip(paging.skip).limit(paging.limit).lean(),
    Storefront.countDocuments(filter),
  ]);
  const stats = await storefrontStats(items.map((s) => s._id), tenantIds);
  return pageResult(items.map((s) => storefrontCard(s, stats.get(String(s._id)))), total, paging);
}

// Storefront page: branding, about, contact + facets for its own search & filters.
export async function storefrontDetail(slug, auth) {
  const sf = await Storefront.findOne({ slug: String(slug).toLowerCase() }).lean();
  if (!sf) return null;
  const tenant = await Tenant.findById(sf.tenantId).lean();
  const tenantLive = tenantLiveCheck(tenant);
  const live = sf.status === 'published' && !sf.adminHidden && tenantLive;
  const canPreview = auth && (auth.role === 'superadmin' || String(auth.tenantId) === String(sf.tenantId));
  if (!live && !canPreview) return null;

  const tenantIds = tenantLive ? [sf.tenantId] : [];
  const match = { ...liveProps(tenantIds), storefrontId: sf._id };
  const [stats, facetRows, cats] = await Promise.all([
    storefrontStats([sf._id], tenantIds),
    Property.find(match).sort({ name: 1 }).select('name slug address.city categoryId subcategoryId themeIds amenities priceFrom maxGuests starRating').lean(),
    categoryMap(),
  ]);

  const count = (arr) => {
    const m = new Map();
    arr.filter(Boolean).forEach((v) => m.set(String(v), (m.get(String(v)) || 0) + 1));
    return m;
  };
  const cityCounts = count(facetRows.map((p) => p.address?.city));
  const typeCounts = count(facetRows.flatMap((p) => [p.categoryId, p.subcategoryId]));
  const themeCounts = count(facetRows.flatMap((p) => p.themeIds || []));
  const amenityCounts = count(facetRows.flatMap((p) => p.amenities || []));
  const prices = facetRows.map((p) => p.priceFrom).filter((v) => v > 0);
  const catFacet = (m) => [...m.entries()].map(([id, n]) => {
    const c = cats.get(id);
    return c && { slug: c.slug, name: c.name, icon: c.icon, count: n };
  }).filter(Boolean);

  return {
    preview: !live,
    storefront: {
      ...storefrontCard(sf, stats.get(String(sf._id))),
      about: sf.about,
      highlights: sf.highlights || [],
      languages: sf.languages || [],
      slides: (sf.slides || []).map((s) => ({ id: s._id, url: s.url, title: s.title, subtitle: s.subtitle })),
      location: sf.location,
      contact: sf.contact,
      socials: sf.socials,
      publishedAt: sf.publishedAt,
      hostSince: tenant?.createdAt,
    },
    properties: facetRows.map((p) => ({ slug: p.slug, name: p.name })),
    facets: {
      cities: [...cityCounts.entries()].map(([name, n]) => ({ name, count: n })).sort((a, b) => b.count - a.count),
      types: catFacet(typeCounts),
      themes: catFacet(themeCounts),
      amenities: [...amenityCounts.entries()].map(([key, n]) => ({ key, count: n })).sort((a, b) => b.count - a.count),
      price: { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 },
      maxGuests: Math.max(0, ...facetRows.map((p) => p.maxGuests || 0)),
      stars: [...new Set(facetRows.map((p) => p.starRating).filter(Boolean))].sort(),
    },
  };
}

export async function createInquiry(slug, data, ip) {
  const sf = await Storefront.findOne({ slug: String(slug).toLowerCase(), status: 'published', adminHidden: false }).lean();
  if (!sf) throw ApiError.notFound('This storefront is not available');
  let propertyId = null;
  if (data.propertySlug) {
    const p = await Property.findOne({ slug: data.propertySlug.toLowerCase(), storefrontId: sf._id }).select('_id').lean();
    propertyId = p?._id || null;
  }
  // Light spam guard: max 5 messages per hour from the same IP to the same storefront
  const recent = await Inquiry.countDocuments({ storefrontId: sf._id, ip, createdAt: { $gte: new Date(Date.now() - 3600_000) } });
  if (recent >= 5) throw new ApiError(429, 'Too many messages — please try again later');
  await Inquiry.create({
    tenantId: sf.tenantId, storefrontId: sf._id, propertyId,
    name: data.name, email: data.email, phone: data.phone || undefined,
    checkIn: data.checkIn || undefined, checkOut: data.checkOut || undefined, guests: data.guests || undefined,
    message: data.message, ip,
  });
}
