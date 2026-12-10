import Plan from '../../models/Plan.js';
import Tenant from '../../models/Tenant.js';
import Storefront from '../../models/Storefront.js';
import Property from '../../models/Property.js';
import Room from '../../models/Room.js';
import ApiError from '../../utils/ApiError.js';
import logger from '../../utils/logger.js';
import { stripeEnabled, getStripe } from '../../config/stripe.js';

// ——— Catalogue ———
export async function listActive() {
  const plans = await Plan.find({ active: true }).sort({ sortOrder: 1, createdAt: 1 });
  return plans.map((p) => p.toPublic());
}

export async function findByCode(code, { activeOnly = false } = {}) {
  if (!code) return null;
  return Plan.findOne({ code: String(code).toLowerCase(), ...(activeOnly && { active: true }) });
}

export async function requireByCode(code, opts) {
  const plan = await findByCode(code, opts);
  if (!plan) throw ApiError.badRequest('This plan is not available', { plan: 'Choose an available plan' });
  return plan;
}

export function priceFor(plan, cycle) {
  const amount = plan?.prices?.[cycle];
  return amount === null || amount === undefined ? null : amount;
}

// ——— Usage & limits ———
export async function usageFor(tenantId) {
  const [storefronts, properties, rooms] = await Promise.all([
    Storefront.countDocuments({ tenantId }),
    Property.countDocuments({ tenantId }),
    Room.aggregate([{ $match: { tenantId } }, { $group: { _id: null, units: { $sum: '$quantity' } } }]),
  ]);
  return { storefronts, properties, rooms: rooms[0]?.units || 0 };
}

// Limits of the tenant's current plan. No plan → nothing allowed.
export async function limitsFor(tenant) {
  const plan = await findByCode(tenant.subscription?.plan);
  if (!plan) return { plan: null, storefronts: 0, properties: 0, rooms: 0 };
  return { plan, ...plan.toPublic().limits };
}

const LIMIT_MESSAGES = {
  storefronts: (n) => `Your plan allows up to ${n} storefront${n === 1 ? '' : 's'}. Upgrade your plan to add more.`,
  properties: (n) => `Your plan allows up to ${n} propert${n === 1 ? 'y' : 'ies'}. Upgrade your plan to add more.`,
  rooms: (n) => `Your plan allows up to ${n} room${n === 1 ? '' : 's'} across all properties. Upgrade your plan to add more.`,
};
const LIMIT_CODES = { storefronts: 'STOREFRONT_LIMIT', properties: 'PROPERTY_LIMIT', rooms: 'ROOM_LIMIT' };

// Throws 403 when adding `extra` more of `kind` would exceed the plan. `used` may be passed in when
// the caller already knows it (e.g. rooms excluding the one being edited).
export async function assertWithinLimit(tenant, kind, { extra = 1, used } = {}) {
  const limits = await limitsFor(tenant);
  const max = limits[kind];
  if (max === null || max === undefined) return; // unlimited
  const current = used ?? (await usageFor(tenant._id))[kind];
  if (current + extra > max) {
    throw new ApiError(403, LIMIT_MESSAGES[kind](max), { code: LIMIT_CODES[kind], limit: max, used: current });
  }
}

// Downgrade guard: which limits would the tenant's current usage exceed on `plan`?
export async function exceededLimits(tenantId, plan) {
  const usage = await usageFor(tenantId);
  const limits = plan.toPublic().limits;
  return Object.keys(limits)
    .filter((k) => limits[k] !== null && usage[k] > limits[k])
    .map((k) => ({ kind: k, used: usage[k], max: limits[k] }));
}

export async function assertFitsPlan(tenantId, plan) {
  const over = await exceededLimits(tenantId, plan);
  if (over.length) {
    const list = over.map((o) => `${o.kind} ${o.used}/${o.max}`).join(', ');
    throw new ApiError(409, `Current usage exceeds the ${plan.name} plan (${list}). Remove some items first.`, { code: 'PLAN_LIMIT_EXCEEDED', over });
  }
}

// ——— Admin CRUD ———
const LIVE_SUB = ['active', 'past_due'];

export async function adminList() {
  const plans = await Plan.find().sort({ sortOrder: 1, createdAt: 1 });
  const counts = await Tenant.aggregate([
    { $match: { 'subscription.plan': { $ne: null } } },
    { $group: { _id: { plan: '$subscription.plan', status: '$subscription.status' }, n: { $sum: 1 } } },
  ]);
  return plans.map((p) => {
    const mine = counts.filter((c) => c._id.plan === p.code);
    return {
      ...p.toPublic(),
      stripeSynced: !!p.stripe?.productId,
      subscribers: mine.filter((c) => LIVE_SUB.includes(c._id.status)).reduce((s, c) => s + c.n, 0),
      totalTenants: mine.reduce((s, c) => s + c.n, 0),
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  });
}

function assertPriced(data) {
  if (data.prices && data.prices.monthly == null && data.prices.yearly == null) {
    throw ApiError.badRequest('Offer at least one billing cycle', { 'prices.monthly': 'Set a monthly or yearly price' });
  }
}

export async function create(data) {
  assertPriced(data);
  if (await Plan.exists({ code: data.code })) throw ApiError.conflict('A plan with this code already exists', { code: 'This code is already used' });
  return Plan.create(data);
}

export async function load(id) {
  if (!/^[a-f\d]{24}$/i.test(String(id))) throw ApiError.notFound('Plan not found');
  const plan = await Plan.findById(id);
  if (!plan) throw ApiError.notFound('Plan not found');
  return plan;
}

export async function update(id, data) {
  const plan = await load(id);
  const merged = { ...plan.toObject().prices, ...(data.prices || {}) };
  assertPriced({ prices: merged });
  const renamed = data.name && data.name !== plan.name;
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined || key === 'code') continue;
    if (key === 'prices' || key === 'limits') {
      for (const [sub, v] of Object.entries(value)) if (v !== undefined) plan.set(`${key}.${sub}`, v);
    } else plan.set(key, value);
  }
  await plan.save();
  if (renamed) await Tenant.updateMany({ 'subscription.plan': plan.code }, { 'subscription.planName': plan.name });
  // Keep the Stripe product name in sync (prices are re-created lazily at the next checkout)
  if (renamed && plan.stripe?.productId && stripeEnabled()) {
    getStripe().products.update(plan.stripe.productId, { name: `Domia ${plan.name}` }).catch((err) => logger.warn('Stripe product rename failed:', err.message));
  }
  return plan;
}

// Plans with subscribers can't be deleted (deactivate them instead) — tenants reference them by code.
export async function remove(id) {
  const plan = await load(id);
  const inUse = await Tenant.countDocuments({ 'subscription.plan': plan.code, 'subscription.status': { $in: LIVE_SUB } });
  if (inUse) {
    throw ApiError.conflict(`${inUse} owner(s) are subscribed to this plan. Move them to another plan or deactivate it instead.`, { code: 'PLAN_IN_USE', count: inUse });
  }
  if (plan.stripe?.productId && stripeEnabled()) {
    await getStripe().products.update(plan.stripe.productId, { active: false }).catch((err) => logger.warn('Stripe product archive failed:', err.message));
  }
  await plan.deleteOne();
  return plan;
}
