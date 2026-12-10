import User from '../../models/User.js';
import Tenant from '../../models/Tenant.js';
import Property from '../../models/Property.js';
import Storefront from '../../models/Storefront.js';
import Inquiry from '../../models/Inquiry.js';
import Room from '../../models/Room.js';
import SubscriptionPayment from '../../models/SubscriptionPayment.js';
import AuditLog from '../../models/AuditLog.js';
import ApiError from '../../utils/ApiError.js';
import logger from '../../utils/logger.js';
import { uniqueSlug } from '../../utils/slugify.js';
import { searchRegex, parsePaging, pageResult, parseSort } from '../../utils/query.js';
import { removeFolder } from '../../utils/storage.js';
import Booking, { HOLDING_STATUSES } from '../../models/Booking.js';
import RoomNight from '../../models/RoomNight.js';
import { refundLatestPayment, cancelNow } from '../billing/billing.service.js';
import * as plans from '../billing/plans.service.js';
import { assertEmailFree, assertPhoneFree } from '../auth/auth.service.js';
import { consentSummary, consentFlag } from '../legal/legal.service.js';

const LIVE = ['active', 'past_due'];

// Admin-granted plan (no payment): marked complimentary, no end date (set one from Subscriptions).
async function grantPlan(tenant, planCode, billingCycle = 'monthly') {
  if (tenant.subscription?.stripeSubscriptionId && LIVE.includes(tenant.subscription.status)) {
    throw ApiError.conflict('This owner pays through Stripe — change or cancel the plan from Subscriptions', { plan: 'Managed by Stripe' });
  }
  if (!planCode) {
    tenant.subscription = { plan: null, planName: null, billingCycle: null, status: 'none', complimentary: false };
    return;
  }
  const plan = await plans.requireByCode(planCode);
  const cycle = plans.priceFor(plan, billingCycle) === null ? (plan.prices.monthly != null ? 'monthly' : 'yearly') : billingCycle;
  tenant.subscription = {
    plan: plan.code, planName: plan.name, billingCycle: cycle, status: 'active',
    currentPeriodStart: new Date(), currentPeriodEnd: null, complimentary: true,
  };
}

// `properties` = all of the tenant's listings; the first one with a cover represents the owner in tables.
function row(tenant, owner, properties = []) {
  const property = properties.find((p) => p.photos?.length) || properties[0];
  return {
    id: tenant._id,
    name: tenant.name,
    slug: tenant.slug,
    status: tenant.status,
    subscription: tenant.subscription,
    review: tenant.review,
    createdAt: tenant.createdAt,
    owner: owner && {
      id: owner._id, firstName: owner.firstName, lastName: owner.lastName, email: owner.email,
      phone: owner.phone, phoneCountry: owner.phoneCountry, status: owner.status, lastLoginAt: owner.lastLoginAt,
      consent: consentFlag(owner),
    },
    property: property && {
      id: property._id, status: property.status, city: property.address?.city,
      cover: property.photos?.[0]?.url, adminHidden: property.adminHidden, featured: property.featured,
    },
    propertyCount: properties.length,
    publishedCount: properties.filter((p) => p.status === 'published').length,
  };
}

export async function list(query) {
  const paging = parsePaging(query);
  const filter = {};
  if (query.status && query.status !== 'all') filter.status = query.status;
  if (query.plan) filter['subscription.plan'] = query.plan;

  const rx = searchRegex(query.q);
  if (rx) {
    const ownerTenantIds = await User.find({ role: 'owner', $or: [{ email: rx }, { firstName: rx }, { lastName: rx }, { phone: rx }] }).distinct('tenantId');
    filter.$or = [{ name: rx }, { slug: rx }, { _id: { $in: ownerTenantIds } }];
  }

  const sort = parseSort(query.sort, ['createdAt', 'name', 'status']);
  const [tenants, total] = await Promise.all([
    Tenant.find(filter).sort(sort).skip(paging.skip).limit(paging.limit).lean(),
    Tenant.countDocuments(filter),
  ]);
  const ids = tenants.map((t) => t._id);
  const [owners, properties] = await Promise.all([
    User.find({ tenantId: { $in: ids }, role: 'owner' }).lean(),
    Property.find({ tenantId: { $in: ids } }).select('tenantId status address photos adminHidden featured').lean(),
  ]);
  const ownerBy = new Map(owners.map((o) => [String(o.tenantId), o]));
  const propBy = new Map();
  for (const p of properties) propBy.set(String(p.tenantId), [...(propBy.get(String(p.tenantId)) || []), p]);

  // Status counts for the tabs (ignores the status filter itself)
  const countFilter = { ...filter };
  delete countFilter.status;
  const counts = await Tenant.aggregate([{ $match: countFilter }, { $group: { _id: '$status', n: { $sum: 1 } } }]);

  return {
    ...pageResult(tenants.map((t) => row(t, ownerBy.get(String(t._id)), propBy.get(String(t._id)))), total, paging),
    counts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
  };
}

async function load(tenantId) {
  const tenant = await Tenant.findById(tenantId);
  if (!tenant) throw ApiError.notFound('B2B owner not found');
  const owner = await User.findOne({ tenantId: tenant._id, role: 'owner' });
  return { tenant, owner };
}

export async function detail(tenantId) {
  const { tenant, owner } = await load(tenantId);
  const [properties, payments, activity, storefronts, bookingCounts] = await Promise.all([
    Property.find({ tenantId }).sort({ createdAt: 1 }).lean(),
    SubscriptionPayment.find({ tenantId }).sort({ createdAt: -1 }).limit(50).lean(),
    AuditLog.find({ $or: [{ targetId: tenant._id }, { targetId: owner?._id }] }).sort({ createdAt: -1 }).limit(30).lean(),
    Storefront.find({ tenantId }).sort({ createdAt: 1 }).lean(),
    Booking.aggregate([{ $match: { tenantId: tenant._id } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  const roomStats = await Room.aggregate([
    { $match: { tenantId: tenant._id } },
    { $group: { _id: '$propertyId', types: { $sum: 1 }, units: { $sum: '$quantity' } } },
  ]);
  const roomsBy = new Map(roomStats.map((r) => [String(r._id), r]));
  const reviewer = tenant.review?.reviewedBy ? await User.findById(tenant.review.reviewedBy).select('firstName lastName email').lean() : null;

  return {
    ...row(tenant, owner, properties),
    notes: tenant.notes,
    reviewer,
    properties: properties.map((p) => ({
      id: p._id, storefrontId: p.storefrontId, name: p.name, slug: p.slug, status: p.status, photos: p.photos.slice(0, 4).map((ph) => ph.url),
      photoCount: p.photos.length, address: p.address, starRating: p.starRating, priceFrom: p.priceFrom,
      publishedAt: p.publishedAt, adminHidden: p.adminHidden, featured: p.featured, setupComplete: !!p.setupCompletedAt,
      rooms: roomsBy.get(String(p._id))?.types || 0, units: roomsBy.get(String(p._id))?.units || 0,
    })),
    storefronts: storefronts.map((s) => ({
      id: s._id, name: s.name, slug: s.slug, logo: s.logo, cover: s.slides?.[0]?.url || null, status: s.status,
      adminHidden: s.adminHidden, featured: s.featured, city: s.location?.city,
      properties: properties.filter((p) => String(p.storefrontId) === String(s._id)).length,
    })),
    payments,
    bookings: Object.fromEntries(bookingCounts.map((b) => [b._id, b.n])),
    usage: await plans.usageFor(tenant._id),
    planLimits: (await plans.limitsFor(tenant)).plan?.toPublic().limits || null,
    activity,
    consent: await consentSummary(owner),
  };
}

export async function create(data) {
  await assertEmailFree(data.email);
  await assertPhoneFree(data.phone);

  const tenant = new Tenant({ name: data.propertyName, slug: await uniqueSlug(Tenant, data.propertyName), notes: data.notes });
  await grantPlan(tenant, data.plan, data.billingCycle);
  // Without a plan the owner must pay at first login, unless the admin explicitly sets another status
  tenant.status = data.status || (data.plan ? 'active' : 'pending_payment');
  tenant.review = { submittedAt: new Date(), ...(tenant.status === 'active' && { reviewedAt: new Date() }) };

  const owner = new User({
    role: 'owner', tenantId: tenant._id, firstName: data.firstName, lastName: data.lastName,
    email: data.email, phone: data.phone || undefined, phoneCountry: data.phone ? data.phoneCountry : undefined, language: data.language || 'it',
  });
  await owner.setPassword(data.password);
  tenant.ownerId = owner._id;

  try {
    await tenant.save();
    await owner.save();
  } catch (err) {
    await Tenant.deleteOne({ _id: tenant._id }).catch(() => {});
    throw err;
  }
  return { tenant, owner };
}

export async function update(tenantId, data, actorId) {
  const { tenant, owner } = await load(tenantId);
  if (!owner) throw ApiError.notFound('Owner account missing');

  if (data.email) await assertEmailFree(data.email, owner._id);
  if (data.phone) await assertPhoneFree(data.phone, owner._id);
  for (const key of ['firstName', 'lastName', 'email', 'language']) {
    if (data[key] !== undefined) owner[key] = data[key];
  }
  if (data.phone !== undefined) {
    owner.phone = data.phone || undefined;
    owner.phoneCountry = data.phone ? data.phoneCountry : undefined;
  }
  if (data.password) {
    await owner.setPassword(data.password);
    owner.tokenVersion += 1; // log the owner out everywhere
  }
  // Business (account) name — each property keeps its own listing name
  if (data.propertyName) tenant.name = data.propertyName;
  if (data.notes !== undefined) tenant.notes = data.notes;
  if (data.plan !== undefined && data.plan !== tenant.subscription?.plan) await grantPlan(tenant, data.plan, data.billingCycle);
  if (data.status && data.status !== tenant.status) {
    tenant.status = data.status;
    tenant.review.reviewedAt = new Date();
    tenant.review.reviewedBy = actorId;
    if (data.status === 'active') tenant.review.reason = undefined;
  }

  await owner.save();
  await tenant.save();
  return { tenant, owner };
}

export async function approve(tenantId, actorId) {
  const { tenant, owner } = await load(tenantId);
  if (!['pending_review', 'rejected'].includes(tenant.status)) {
    throw ApiError.badRequest(`Cannot approve an account that is "${tenant.status}"`);
  }
  tenant.status = 'active';
  tenant.review.reviewedAt = new Date();
  tenant.review.reviewedBy = actorId;
  tenant.review.reason = undefined;
  tenant.review.acknowledgedAt = undefined;
  await tenant.save();
  // TODO (Step 6): email via AWS SES
  logger.info(`[email] Approval notice → ${owner?.email}: "${tenant.name}" is approved`);
  return tenant;
}

export async function reject(tenantId, reason, actorId) {
  const { tenant, owner } = await load(tenantId);
  if (tenant.status !== 'pending_review') throw ApiError.badRequest('Only applications under review can be rejected');
  tenant.status = 'rejected';
  tenant.review.reviewedAt = new Date();
  tenant.review.reviewedBy = actorId;
  tenant.review.reason = reason;
  await tenant.save();
  // Stop the Stripe subscription (no renewals) and refund the application payment
  await cancelNow(tenant);
  await Tenant.updateOne({ _id: tenant._id }, { 'subscription.status': 'canceled', 'subscription.canceledAt': new Date() });
  const refund = await refundLatestPayment(tenant._id);
  logger.info(`[email] Rejection notice → ${owner?.email}: ${reason}`);
  return { tenant, refund };
}

export async function suspend(tenantId, reason, actorId) {
  const { tenant } = await load(tenantId);
  if (tenant.status === 'suspended') throw ApiError.badRequest('Account is already suspended');
  tenant.status = 'suspended';
  tenant.review.reason = reason;
  tenant.review.reviewedAt = new Date();
  tenant.review.reviewedBy = actorId;
  await tenant.save();
  return tenant;
}

export async function reactivate(tenantId, actorId) {
  const { tenant } = await load(tenantId);
  if (tenant.status !== 'suspended') throw ApiError.badRequest('Only suspended accounts can be reactivated');
  tenant.status = 'active';
  tenant.review.reason = undefined;
  tenant.review.reviewedAt = new Date();
  tenant.review.reviewedBy = actorId;
  await tenant.save();
  return tenant;
}

// Permanently removes the owner, their property, rooms, payments and uploaded photos.
export async function remove(tenantId) {
  const { tenant, owner } = await load(tenantId);
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = await Booking.countDocuments({ tenantId: tenant._id, status: { $in: HOLDING_STATUSES }, checkOut: { $gt: today } });
  if (upcoming) {
    throw ApiError.conflict(`This owner has ${upcoming} upcoming guest booking(s). Cancel them (with refunds) before deleting the account.`, { code: 'HAS_BOOKINGS', count: upcoming });
  }
  await cancelNow(tenant);
  await Promise.all([
    Booking.deleteMany({ tenantId: tenant._id }),
    RoomNight.deleteMany({ tenantId: tenant._id }),
    Room.deleteMany({ tenantId: tenant._id }),
    Property.deleteMany({ tenantId: tenant._id }),
    Storefront.deleteMany({ tenantId: tenant._id }),
    Inquiry.deleteMany({ tenantId: tenant._id }),
    SubscriptionPayment.deleteMany({ tenantId: tenant._id }),
    User.deleteMany({ tenantId: tenant._id }),
  ]);
  await tenant.deleteOne();
  await removeFolder(`tenants/${tenant._id}`);
  return { tenant, owner };
}
