import Property from '../../models/Property.js';
import Room from '../../models/Room.js';
import Category from '../../models/Category.js';
import Storefront from '../../models/Storefront.js';
import { resolveForProperty, findForTenant as findStorefront } from '../storefront/storefront.service.js';
import ApiError from '../../utils/ApiError.js';
import * as plans from '../billing/plans.service.js';
import Booking, { HOLDING_STATUSES } from '../../models/Booking.js';
import RoomNight from '../../models/RoomNight.js';
import { saveFile, removeFile } from '../../utils/storage.js';
import { uniqueSlug } from '../../utils/slugify.js';

export const MAX_PHOTOS = 30;
export const MIN_PHOTOS_TO_PUBLISH = 3;
export const MIN_DESCRIPTION = 80;

const photoFolder = (property) => `tenants/${property.tenantId}/properties/${property._id}`;

// ——— Owner's properties ———
export async function findForTenant(tenantId, propertyId) {
  if (!/^[a-f\d]{24}$/i.test(String(propertyId))) throw ApiError.notFound('Property not found');
  const property = await Property.findOne({ _id: propertyId, tenantId });
  if (!property) throw ApiError.notFound('Property not found');
  return property;
}

// Table rows for the owner's "Properties" page.
export async function listForTenant(tenant) {
  const properties = await Property.find({ tenantId: tenant._id }).sort({ createdAt: 1 }).lean();
  const ids = properties.map((p) => p._id);
  const [rooms, cats, sfs] = await Promise.all([
    Room.aggregate([{ $match: { propertyId: { $in: ids } } }, { $group: { _id: '$propertyId', types: { $sum: 1 }, units: { $sum: '$quantity' }, active: { $sum: { $cond: ['$active', 1, 0] } } } }]),
    Category.find({ group: 'type' }).select('name slug icon').lean(),
    Storefront.find({ tenantId: tenant._id }).select('name slug logo status').sort({ createdAt: 1 }).lean(),
  ]);
  const sfBy = new Map(sfs.map((s) => [String(s._id), { id: s._id, name: s.name, slug: s.slug, logo: s.logo, status: s.status }]));
  const roomsBy = new Map(rooms.map((r) => [String(r._id), r]));
  const catBy = new Map(cats.map((c) => [String(c._id), { name: c.name, slug: c.slug, icon: c.icon }]));

  const items = properties.map((p) => {
    const r = roomsBy.get(String(p._id)) || { types: 0, units: 0, active: 0 };
    const checks = checklistFrom(p, r.active);
    return {
      id: p._id, name: p.name, slug: p.slug, status: p.status, cover: p.photos?.[0]?.url || null,
      category: catBy.get(String(p.categoryId)) || null, subcategory: catBy.get(String(p.subcategoryId)) || null,
      city: p.address?.city || '', region: p.address?.region || '',
      rooms: { types: r.types, units: r.units }, priceFrom: p.priceFrom, photos: p.photos?.length || 0,
      progress: Math.round((checks.filter((c) => c.done).length / checks.length) * 100),
      storefront: sfBy.get(String(p.storefrontId)) || null,
      setupComplete: !!p.setupCompletedAt, adminHidden: p.adminHidden, updatedAt: p.updatedAt, publishedAt: p.publishedAt,
    };
  });
  const usedUnits = items.reduce((s, i) => s + i.rooms.units, 0);
  const limits = await plans.limitsFor(tenant);
  return {
    items,
    storefronts: [...sfBy.values()],
    limits: {
      properties: { used: items.length, max: limits.properties },
      rooms: { used: usedUnits, max: limits.rooms },
      storefronts: { used: sfs.length, max: limits.storefronts },
      plan: tenant.subscription?.plan || null,
      planName: limits.plan?.name || tenant.subscription?.planName || null,
    },
  };
}

export async function create(tenant, data) {
  await plans.assertWithinLimit(tenant, 'properties');
  const storefront = await resolveForProperty(tenant._id, data.storefrontId);
  const blank = new Property({ tenantId: tenant._id, storefrontId: storefront._id, name: data.name, slug: await uniqueSlug(Property, data.name) });
  const property = await update(blank, { ...data, storefrontId: undefined });
  // Two requests racing past the check: the later one is rolled back.
  const { properties: max } = await plans.limitsFor(tenant);
  if (max !== null) {
    const newer = await Property.countDocuments({ tenantId: tenant._id, _id: { $lte: property._id } });
    if (newer > max) {
      await Property.deleteOne({ _id: property._id });
      await plans.assertWithinLimit(tenant, 'properties');
    }
  }
  return property;
}

// Upcoming stays that still occupy rooms (blocks deleting a property/room or shrinking inventory)
export async function activeBookingCount(filter) {
  const today = new Date().toISOString().slice(0, 10);
  return Booking.countDocuments({ ...filter, status: { $in: HOLDING_STATUSES }, checkOut: { $gt: today } });
}

export async function remove(property) {
  const active = await activeBookingCount({ propertyId: property._id });
  if (active) {
    throw new ApiError(409, `This property has ${active} upcoming booking(s). Cancel them before deleting it.`, { code: 'HAS_BOOKINGS', count: active });
  }
  const rooms = await Room.find({ propertyId: property._id }).lean();
  const files = [...property.photos.map((p) => p.url), ...rooms.flatMap((r) => (r.photos || []).map((p) => p.url))];
  await Promise.all(files.map((url) => removeFile(url).catch(() => {})));
  await Room.deleteMany({ propertyId: property._id });
  await RoomNight.deleteMany({ propertyId: property._id });
  await property.deleteOne();
}

export async function completeSetup(property) {
  property.setupCompletedAt ??= new Date();
  await property.save();
  return property;
}

async function validateCategories(property, data) {
  const categoryId = data.categoryId !== undefined ? data.categoryId : property.categoryId;
  const subcategoryId = data.subcategoryId !== undefined ? data.subcategoryId : property.subcategoryId;

  if (categoryId) {
    const cat = await Category.findOne({ _id: categoryId, group: 'type', parentId: null });
    if (!cat) throw ApiError.badRequest('Invalid property type', { categoryId: 'Invalid property type' });
  }
  if (subcategoryId) {
    const sub = await Category.findOne({ _id: subcategoryId, group: 'type' });
    if (!sub || String(sub.parentId) !== String(categoryId)) {
      throw ApiError.badRequest('Sub-category does not belong to the selected type', { subcategoryId: 'Choose a sub-category of the selected type' });
    }
  }
  // Changing the type clears an incompatible sub-category
  if (data.categoryId !== undefined && data.subcategoryId === undefined && String(data.categoryId) !== String(property.categoryId)) {
    data.subcategoryId = null;
  }
  if (data.themeIds?.length) {
    const count = await Category.countDocuments({ _id: { $in: data.themeIds }, group: 'theme' });
    if (count !== new Set(data.themeIds).size) throw ApiError.badRequest('Invalid theme', { themeIds: 'Invalid theme' });
  }
}

// Merges nested objects (address, contact, policies…) instead of replacing them.
export async function update(property, data) {
  await validateCategories(property, data);
  if (data.storefrontId) await findStorefront(property.tenantId, data.storefrontId); // must be one of the owner's
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [sub, subValue] of Object.entries(value)) property.set(`${key}.${sub}`, subValue);
    } else {
      property.set(key, value);
    }
  }
  await property.save();
  // A published listing that no longer meets requirements goes back to draft
  await enforcePublishable(property);
  return property;
}

// ——— Photos ———
export async function addPhotos(property, files) {
  if (!files?.length) throw ApiError.badRequest('No images uploaded');
  if (property.photos.length + files.length > MAX_PHOTOS) {
    throw ApiError.badRequest(`You can upload up to ${MAX_PHOTOS} photos`);
  }
  for (const file of files) {
    const url = await saveFile(file, photoFolder(property));
    property.photos.push({ url });
  }
  await property.save();
  return property;
}

export async function removePhoto(property, photoId) {
  const photo = property.photos.id(photoId);
  if (!photo) throw ApiError.notFound('Photo not found');
  await removeFile(photo.url);
  photo.deleteOne();
  await property.save();
  await enforcePublishable(property);
  return property;
}

export async function reorderPhotos(property, order) {
  const byId = new Map(property.photos.map((p) => [String(p._id), p]));
  if (order.length !== byId.size || order.some((id) => !byId.has(id))) {
    throw ApiError.badRequest('Order must contain every photo exactly once');
  }
  property.photos = order.map((id) => byId.get(id));
  await property.save();
  return property;
}

export async function captionPhoto(property, photoId, caption) {
  const photo = property.photos.id(photoId);
  if (!photo) throw ApiError.notFound('Photo not found');
  photo.caption = caption;
  await property.save();
  return property;
}

// ——— Rooms ———
// Keeps price/guest summary on the property in sync for search & listing cards.
export async function recalcSummary(property) {
  const rooms = await Room.find({ propertyId: property._id, active: true }).lean();
  property.priceFrom = rooms.length ? Math.min(...rooms.map((r) => r.basePrice)) : 0;
  const cheapest = rooms.find((r) => r.basePrice === property.priceFrom);
  property.compareAtFrom = cheapest?.compareAtPrice || 0;
  property.maxGuests = rooms.length ? Math.max(...rooms.map((r) => r.maxGuests)) : 0;
  await property.save();
}

// The plan's room limit counts units across ALL of the owner's properties.
async function assertRoomLimit(tenant, extraUnits, excludeRoomId) {
  const rooms = await Room.find({ tenantId: tenant._id, _id: { $ne: excludeRoomId } }).select('quantity').lean();
  const used = rooms.reduce((sum, r) => sum + (r.quantity || 1), 0);
  await plans.assertWithinLimit(tenant, 'rooms', { extra: extraUnits, used });
}

// Units can't drop below what is already booked on any future night.
async function assertQuantityCoversBookings(room, quantity) {
  const today = new Date().toISOString().slice(0, 10);
  const peak = await RoomNight.findOne({ roomId: room._id, date: { $gte: today } }).sort({ booked: -1 }).lean();
  if (peak && peak.booked > quantity) {
    throw new ApiError(409, `${peak.booked} unit(s) of this room are already booked on ${peak.date}. Keep at least ${peak.booked}.`, { code: 'HAS_BOOKINGS', booked: peak.booked });
  }
}

export async function listRooms(property) {
  return Room.find({ propertyId: property._id }).sort({ sortOrder: 1, createdAt: 1 });
}

export async function createRoom(tenant, property, data) {
  await assertRoomLimit(tenant, data.quantity || 1);
  const count = await Room.countDocuments({ propertyId: property._id });
  const room = await Room.create({ ...data, tenantId: tenant._id, propertyId: property._id, sortOrder: count });
  await recalcSummary(property);
  return room;
}

export async function updateRoom(tenant, property, roomId, data) {
  const room = await Room.findOne({ _id: roomId, propertyId: property._id });
  if (!room) throw ApiError.notFound('Room not found');
  if (data.quantity !== undefined) {
    await assertRoomLimit(tenant, data.quantity, room._id);
    await assertQuantityCoversBookings(room, data.quantity);
  }
  room.set(data);
  await room.save();
  await recalcSummary(property);
  await enforcePublishable(property);
  return room;
}

export async function deleteRoom(property, roomId) {
  const existing = await Room.findOne({ _id: roomId, propertyId: property._id });
  if (!existing) throw ApiError.notFound('Room not found');
  const active = await activeBookingCount({ roomId: existing._id });
  if (active) throw new ApiError(409, `This room has ${active} upcoming booking(s). Cancel them before deleting it.`, { code: 'HAS_BOOKINGS', count: active });
  const room = await Room.findOneAndDelete({ _id: roomId, propertyId: property._id });
  if (!room) throw ApiError.notFound('Room not found');
  await RoomNight.deleteMany({ roomId: room._id });
  await Promise.all((room.photos || []).map((p) => removeFile(p.url)));
  await recalcSummary(property);
  await enforcePublishable(property);
}

export async function addRoomPhotos(property, roomId, files) {
  const room = await Room.findOne({ _id: roomId, propertyId: property._id });
  if (!room) throw ApiError.notFound('Room not found');
  if (room.photos.length + files.length > 10) throw ApiError.badRequest('Up to 10 photos per room');
  for (const file of files) room.photos.push({ url: await saveFile(file, `${photoFolder(property)}/rooms`) });
  await room.save();
  return room;
}

export async function removeRoomPhoto(property, roomId, photoId) {
  const room = await Room.findOne({ _id: roomId, propertyId: property._id });
  const photo = room?.photos.id(photoId);
  if (!photo) throw ApiError.notFound('Photo not found');
  await removeFile(photo.url);
  photo.deleteOne();
  await room.save();
  return room;
}

// ——— Publishing ———
// Requirements a listing must meet before it can appear on the landing page.
export async function checklist(property) {
  const activeRooms = await Room.countDocuments({ propertyId: property._id, active: true });
  return checklistFrom(property, activeRooms);
}

function checklistFrom(property, activeRooms) {
  return [
    { key: 'basics', done: !!(property.name && property.categoryId) },
    { key: 'description', done: (property.description || '').length >= MIN_DESCRIPTION },
    { key: 'location', done: !!(property.address?.city && property.address?.line1) },
    { key: 'photos', done: (property.photos?.length || 0) >= MIN_PHOTOS_TO_PUBLISH },
    { key: 'rooms', done: activeRooms > 0 },
  ];
}

export async function publish(property) {
  const items = await checklist(property);
  const missing = items.filter((i) => !i.done).map((i) => i.key);
  if (missing.length) throw ApiError.badRequest('Complete your listing before publishing', { code: 'INCOMPLETE', missing });
  property.status = 'published';
  property.publishedAt ??= new Date();
  await property.save();
  return property;
}

export async function unpublish(property) {
  property.status = 'draft';
  await property.save();
  return property;
}

async function enforcePublishable(property) {
  if (property.status !== 'published') return;
  const items = await checklist(property);
  if (items.some((i) => !i.done)) {
    property.status = 'draft';
    await property.save();
  }
}
