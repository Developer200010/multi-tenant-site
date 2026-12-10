import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Booking, { HOLDING_STATUSES } from '../../models/Booking.js';
import Property from '../../models/Property.js';
import Room from '../../models/Room.js';
import Tenant, { ACCESS_STATUSES } from '../../models/Tenant.js';
import User from '../../models/User.js';
import RoomNight from '../../models/RoomNight.js';
import ApiError from '../../utils/ApiError.js';
import logger from '../../utils/logger.js';
import { runInTransaction } from '../../utils/transaction.js';
import { parsePaging, pageResult, searchRegex, parseSort } from '../../utils/query.js';
import { stripeEnabled, getStripe } from '../../config/stripe.js';
import env from '../../config/env.js';
import * as inv from './inventory.js';
import * as pay from './booking.payments.js';

const { historyEntry } = pay;
const isId = (v) => mongoose.isValidObjectId(v) && /^[a-f\d]{24}$/i.test(String(v));

// ——— References ———
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newReference() {
  const bytes = crypto.randomBytes(8);
  return `DM-${[...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join('')}`;
}

// ——— Cancellation policy (snapshotted on the booking) ———
// flexible: full refund ≥ 24h before check-in · moderate: full ≥ 5 days · strict: 50% ≥ 14 days · nonRefundable: none
const POLICY = {
  flexible: { hours: 24, pct: 1 },
  moderate: { hours: 5 * 24, pct: 1 },
  strict: { hours: 14 * 24, pct: 0.5 },
  nonRefundable: { hours: Infinity, pct: 0 },
};

function checkInMoment(booking) {
  const time = /^\d{2}:\d{2}$/.test(booking.property?.checkInFrom || '') ? booking.property.checkInFrom : '15:00';
  return new Date(`${booking.checkIn}T${time}:00Z`);
}

// What the guest gets back if they cancel now.
export function guestRefund(booking, now = new Date()) {
  const net = (booking.payment?.amountPaid || 0) - (booking.payment?.amountRefunded || 0);
  const policy = POLICY[booking.property?.cancellationPolicy] || POLICY.moderate;
  const hoursLeft = (checkInMoment(booking) - now) / 3_600_000;
  const pct = hoursLeft >= policy.hours ? policy.pct : 0;
  const deadline = Number.isFinite(policy.hours) ? new Date(checkInMoment(booking).getTime() - policy.hours * 3_600_000) : null;
  return { amount: Math.round(net * pct), percent: Math.round(pct * 100), deadline };
}

// ——— Loading ———
async function tenantIsLive(tenantId) {
  const tenant = await Tenant.findById(tenantId).lean();
  return tenant && tenant.status === 'active' && ACCESS_STATUSES.includes(tenant.subscription?.status) ? tenant : null;
}

async function loadBookableProperty(slug) {
  const property = await Property.findOne({ slug: String(slug || '').toLowerCase() }).lean();
  const live = property && property.status === 'published' && !property.adminHidden && await tenantIsLive(property.tenantId);
  if (!live) throw ApiError.notFound('This property is not accepting bookings');
  return property;
}

async function loadRoom(property, roomId, { activeOnly = true } = {}) {
  if (!isId(roomId)) throw ApiError.badRequest('Choose a room', { roomId: 'Choose a room' });
  const room = await Room.findOne({ _id: roomId, propertyId: property._id, ...(activeOnly && { active: true }) });
  if (!room) throw ApiError.badRequest('This room is not available', { roomId: 'This room is not available' });
  return room;
}

const onlineAvailable = (property) => property.booking?.paymentMode === 'online' && stripeEnabled();

// ——— Stale payment holds ———
let lastSweep = 0;
export async function expireStaleHolds({ force = false } = {}) {
  if (!force && Date.now() - lastSweep < 30_000) return;
  lastSweep = Date.now();
  const stale = await Booking.find({ status: 'pending', paymentStatus: 'pending', holdExpiresAt: { $lt: new Date() } }).limit(50);
  for (const b of stale) {
    // eslint-disable-next-line no-await-in-loop
    await pay.expireOrRecover(b).catch((err) => logger.error(`Expire booking ${b.reference} failed:`, err.message));
  }
}

// ——— Availability & price quote (public) ———
export async function quote(slug, { checkIn, checkOut, adults = 2, children = 0 }) {
  await expireStaleHolds();
  const property = await loadBookableProperty(slug);
  const nights = inv.assertStayDates(checkIn, checkOut);
  const guests = Math.max(1, Number(adults) || 1) + Math.max(0, Number(children) || 0);
  const rooms = await Room.find({ propertyId: property._id, active: true }).sort({ sortOrder: 1, basePrice: 1 });
  const free = await inv.availability(rooms, checkIn, checkOut);
  return {
    checkIn, checkOut, nights, guests,
    booking: { paymentMode: onlineAvailable(property) ? 'online' : 'property', instantBook: property.booking?.instantBook !== false },
    rooms: rooms.map((r) => ({
      id: r._id, name: r.name, maxGuests: r.maxGuests,
      available: free.get(String(r._id)) || 0,
      fits: r.maxGuests >= guests,
      nightlyRate: r.basePrice,
      total: r.basePrice * nights,
    })),
  };
}

const priceStay = (room, nights) => ({ nightlyRate: room.basePrice, subtotal: room.basePrice * nights, total: room.basePrice * nights, currency: 'eur' });

function snapshot(property) {
  return {
    name: property.name,
    slug: property.slug,
    city: property.address?.city,
    address: [property.address?.line1, property.address?.postalCode, property.address?.city].filter(Boolean).join(', '),
    cover: property.photos?.[0]?.url || null,
    checkInFrom: property.checkIn?.from || '15:00',
    checkInUntil: property.checkIn?.until || '20:00',
    checkOutUntil: property.checkOut?.until || '11:00',
    cancellationPolicy: property.policies?.cancellation || 'moderate',
    contactEmail: property.contact?.email,
    contactPhone: property.contact?.phone,
  };
}

// Writes the booking and takes its nights in one transaction.
async function insertWithHold(room, doc) {
  const _id = new mongoose.Types.ObjectId();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const reference = newReference();
    try {
      // eslint-disable-next-line no-await-in-loop
      await runInTransaction(async (session) => {
        await inv.holdNights(room, doc.checkIn, doc.checkOut, session);
        try {
          await Booking.create([{ ...doc, _id, reference, inventoryHeld: true }], { session });
        } catch (err) {
          if (!session) await inv.releaseDates(room._id, doc.checkIn, doc.checkOut);
          throw err;
        }
      });
      return Booking.findById(_id);
    } catch (err) {
      if (err.code === 11000 && err.keyPattern?.reference) continue; // reference collision → new one
      throw err;
    }
  }
  throw new ApiError(500, 'Could not create the booking, please try again');
}

// ——— Visitor creates a booking ———
export async function createForGuest(auth, data) {
  await expireStaleHolds();
  const user = await User.findById(auth.userId);
  if (!user || user.role !== 'guest' || user.status !== 'active') throw ApiError.forbidden('Sign in with a traveller account to book');

  const property = await loadBookableProperty(data.propertySlug);
  const room = await loadRoom(property, data.roomId);
  const nights = inv.assertStayDates(data.checkIn, data.checkOut);
  const guests = { adults: data.adults, children: data.children || 0 };
  if (guests.adults + guests.children > room.maxGuests) {
    throw ApiError.badRequest(`This room sleeps up to ${room.maxGuests} guests`, { adults: `Up to ${room.maxGuests} guests` });
  }

  // Same visitor, same room & dates, still waiting for payment → reuse it instead of holding twice
  const dup = await Booking.findOne({
    guestUserId: user._id, roomId: room._id, checkIn: data.checkIn, checkOut: data.checkOut, status: 'pending', paymentStatus: 'pending',
  });
  if (dup) return { booking: dup, checkoutUrl: dup.payment?.stripeSessionUrl || null };

  const online = property.booking?.paymentMode === 'online';
  if (online && !stripeEnabled()) {
    throw new ApiError(503, 'Online payment is temporarily unavailable for this property. Please try again later.', { code: 'PAYMENTS_DISABLED' });
  }
  const instant = property.booking?.instantBook !== false;
  const booking = await insertWithHold(room, {
    tenantId: property.tenantId,
    storefrontId: property.storefrontId,
    propertyId: property._id,
    roomId: room._id,
    guestUserId: user._id,
    property: snapshot(property),
    room: { name: room.name, type: room.type },
    checkIn: data.checkIn,
    checkOut: data.checkOut,
    nights,
    guests,
    guest: { ...data.guest, email: data.guest.email || user.email },
    pricing: priceStay(room, nights),
    status: online || !instant ? 'pending' : 'confirmed',
    paymentStatus: online ? 'pending' : 'unpaid',
    payment: { method: online ? 'online' : 'property' },
    requiresApproval: !instant,
    holdExpiresAt: online ? new Date(Date.now() + (env.bookingHoldMinutes + 10) * 60_000) : null, // replaced once the Stripe session exists
    confirmedAt: !online && instant ? new Date() : undefined,
    source: 'direct',
    history: [historyEntry(auth, 'created'), ...(!online && instant ? [historyEntry(null, 'confirmed', 'Instant booking')] : [])],
  });

  if (!online) return { booking, checkoutUrl: null };
  try {
    const session = await pay.createCheckoutSession(booking, { language: user.language });
    return { booking: await Booking.findById(booking._id), checkoutUrl: session.url };
  } catch (err) {
    // Payment page could not be opened: give the rooms back
    await pay.markExpired(booking, { note: 'Payment page could not be created' });
    throw err;
  }
}

// ——— Admin creates a booking manually (any property; past dates allowed) ———
export async function createByAdmin(auth, data) {
  if (!isId(data.propertyId)) throw ApiError.badRequest('Choose a property', { propertyId: 'Choose a property' });
  const property = await Property.findById(data.propertyId).lean();
  if (!property) throw ApiError.badRequest('Property not found', { propertyId: 'Property not found' });
  const room = await loadRoom(property, data.roomId, { activeOnly: false });
  const nights = inv.assertStayDates(data.checkIn, data.checkOut, { allowPast: true });
  if (data.adults + (data.children || 0) > room.maxGuests) {
    throw ApiError.badRequest(`This room sleeps up to ${room.maxGuests} guests`, { adults: `Up to ${room.maxGuests} guests` });
  }
  let guestUser = null;
  if (data.guestUserId) {
    guestUser = await User.findOne({ _id: data.guestUserId, role: 'guest' });
    if (!guestUser) throw ApiError.badRequest('Traveller not found', { guestUserId: 'Traveller not found' });
  }
  const guest = {
    firstName: data.guest?.firstName || guestUser?.firstName,
    lastName: data.guest?.lastName || guestUser?.lastName,
    email: data.guest?.email || guestUser?.email,
    phone: data.guest?.phone || guestUser?.phone,
    arrivalTime: data.guest?.arrivalTime,
    specialRequests: data.guest?.specialRequests,
  };
  if (!guest.firstName || !guest.lastName || !guest.email) {
    throw ApiError.badRequest('Enter the guest\'s name and email', { 'guest.firstName': 'Required' });
  }
  const pricing = priceStay(room, nights);
  if (data.total !== undefined) pricing.total = data.total;
  const status = data.status || 'confirmed';
  const paid = data.paymentStatus === 'paid';
  return insertWithHold(room, {
    tenantId: property.tenantId,
    storefrontId: property.storefrontId,
    propertyId: property._id,
    roomId: room._id,
    guestUserId: guestUser?._id || null,
    property: snapshot(property),
    room: { name: room.name, type: room.type },
    checkIn: data.checkIn,
    checkOut: data.checkOut,
    nights,
    guests: { adults: data.adults, children: data.children || 0 },
    guest,
    pricing,
    status,
    paymentStatus: paid ? 'paid' : 'unpaid',
    payment: { method: 'manual', amountPaid: paid ? pricing.total : 0, ...(paid && { paidAt: new Date() }) },
    confirmedAt: status === 'confirmed' ? new Date() : undefined,
    source: 'admin',
    ownerNote: data.ownerNote,
    history: [historyEntry(auth, 'created', 'Created by Super Admin')],
  });
}

// ——— Status changes ———
const RULES = {
  confirm: { from: ['pending'], to: 'confirmed' },
  reject: { from: ['pending'], to: 'rejected', release: true },
  cancel: { from: ['pending', 'confirmed'], to: 'cancelled', release: true },
  complete: { from: ['confirmed'], to: 'completed' },
  no_show: { from: ['confirmed'], to: 'no_show', release: true },
};

const VERB = { confirm: 'confirmed', reject: 'rejected', cancel: 'cancelled', complete: 'completed', no_show: 'marked as no-show' };

// Atomically moves a booking from an allowed status to the next one (and frees its rooms if needed).
async function transition(booking, action, auth, { reason, extraSet = {} } = {}) {
  const rule = RULES[action];
  if (!rule.from.includes(booking.status)) {
    throw ApiError.conflict(`A ${booking.status.replace('_', '-')} booking cannot be ${VERB[action]}`, { code: 'INVALID_STATUS', status: booking.status });
  }
  let updated;
  await runInTransaction(async (session) => {
    updated = await Booking.findOneAndUpdate(
      { _id: booking._id, status: { $in: rule.from } },
      {
        $set: {
          status: rule.to,
          ...(rule.to === 'confirmed' && { confirmedAt: new Date() }),
          ...(['cancelled', 'rejected'].includes(rule.to) && {
            'cancellation.at': new Date(), 'cancellation.by': auth?.userId, 'cancellation.role': auth?.role, 'cancellation.reason': reason,
          }),
          ...extraSet,
        },
        $push: { history: historyEntry(auth, rule.to, reason) },
      },
      { returnDocument: 'after', session },
    );
    if (!updated) throw ApiError.conflict('This booking was changed meanwhile — refresh and try again');
    if (rule.release) await inv.releaseBooking(updated, session);
  });
  return Booking.findById(booking._id);
}

// Stops an unfinished online payment before cancelling (the guest can no longer pay it).
async function closeOpenPayment(booking) {
  if (booking.paymentStatus !== 'pending' || !booking.payment?.stripeSessionId) return booking;
  const synced = await pay.syncSession(booking, booking.payment.stripeSessionId).catch(() => booking);
  if (synced.paymentStatus !== 'pending') return synced;
  await getStripe().checkout.sessions.expire(booking.payment.stripeSessionId).catch(() => {});
  return synced;
}

async function refundAfter(booking, amount, auth, note) {
  try {
    await pay.refundBooking(booking, amount, auth, note);
  } catch (err) {
    logger.error(`Refund for ${booking.reference} failed:`, err.message);
    await Booking.updateOne({ _id: booking._id }, {
      'payment.failureReason': 'refund_failed',
      $push: { history: historyEntry(null, 'refund_failed', err.message) },
    });
    return { refundError: 'The booking was cancelled but the refund could not be issued automatically. A Super Admin can retry it.' };
  }
  return {};
}

export async function guestCancel(booking, auth, reason) {
  if (booking.checkIn <= inv.todayLocal()) throw ApiError.conflict('Bookings can no longer be cancelled online on or after the check-in day. Please contact the host.');
  const current = await closeOpenPayment(booking);
  const refund = guestRefund(current);
  const updated = await transition(current, 'cancel', auth, { reason: reason || 'Cancelled by guest' });
  const extra = refund.amount ? await refundAfter(updated, refund.amount, auth, 'Guest cancellation') : {};
  return { booking: await Booking.findById(booking._id), refund: refund.amount, ...extra };
}

// Owner/admin: accept, reject, cancel, complete, no-show. Host-side cancellations refund in full by default.
export async function act(booking, action, auth, { reason, refundAmount } = {}) {
  if (!RULES[action]) throw ApiError.badRequest('Unknown action');
  if (action === 'confirm' && booking.paymentStatus === 'pending') {
    throw ApiError.conflict('The guest has not completed the online payment yet');
  }
  if (['complete', 'no_show'].includes(action) && booking.checkIn > inv.todayLocal()) {
    throw ApiError.conflict('This stay has not started yet');
  }
  const current = ['reject', 'cancel'].includes(action) ? await closeOpenPayment(booking) : booking;
  const updated = await transition(current, action, auth, { reason });
  if (!['reject', 'cancel'].includes(action)) return { booking: updated };
  const net = (updated.payment?.amountPaid || 0) - (updated.payment?.amountRefunded || 0);
  const amount = refundAmount === undefined ? net : Math.min(refundAmount, net);
  const extra = amount > 0 ? await refundAfter(updated, amount, auth, action === 'reject' ? 'Booking request declined' : 'Cancelled by host') : {};
  return { booking: await Booking.findById(booking._id), refund: amount, ...extra };
}

// Pay-at-property / manual bookings: record that the guest paid.
export async function markPaid(booking, auth, amount) {
  if (booking.payment?.method === 'online') throw ApiError.conflict('Online payments are recorded automatically by Stripe');
  if (['paid', 'refunded', 'partially_refunded'].includes(booking.paymentStatus)) throw ApiError.conflict('This booking is already marked as paid');
  const value = amount ?? booking.pricing.total;
  await Booking.updateOne({ _id: booking._id }, {
    $set: { paymentStatus: 'paid', 'payment.amountPaid': value, 'payment.paidAt': new Date() },
    $push: { history: historyEntry(auth, 'paid', `Payment of ${(value / 100).toFixed(2)} recorded`) },
  });
  return Booking.findById(booking._id);
}

export async function adminRefund(booking, auth, amount, note) {
  const net = (booking.payment?.amountPaid || 0) - (booking.payment?.amountRefunded || 0);
  if (net <= 0) throw ApiError.conflict('Nothing left to refund on this booking');
  await pay.refundBooking(booking, amount ?? net, auth, note || 'Refund by Super Admin');
  await Booking.updateOne({ _id: booking._id }, { $unset: { 'payment.failureReason': 1 } });
  return Booking.findById(booking._id);
}

// ——— Changes to dates / room / guests / details ———
const GUEST_FIELDS = ['firstName', 'lastName', 'email', 'phone', 'arrivalTime', 'specialRequests'];

export async function modify(booking, changes, auth, { role }) {
  const isGuest = role === 'guest';
  const holding = HOLDING_STATUSES.includes(booking.status);
  if (isGuest) {
    if (!holding || booking.checkIn < inv.todayLocal()) throw ApiError.conflict('This booking can no longer be changed online. Please contact the host.');
    if (changes.guest?.email !== undefined) delete changes.guest.email; // the account email is used
  }

  const changingStay = ['checkIn', 'checkOut', 'roomId'].some((k) => changes[k] !== undefined && String(changes[k]) !== String(booking[k]));
  const set = {};
  const notes = [];

  if (changes.guest) {
    for (const k of GUEST_FIELDS) {
      if (changes.guest[k] !== undefined && changes.guest[k] !== booking.guest?.[k]) {
        set[`guest.${k}`] = changes.guest[k];
        notes.push(k);
      }
    }
  }
  if (!isGuest && changes.ownerNote !== undefined) set.ownerNote = changes.ownerNote;

  const property = await Property.findById(booking.propertyId).lean();
  const roomId = changes.roomId ?? booking.roomId;
  const room = property ? await Room.findOne({ _id: roomId, propertyId: booking.propertyId }) : null;
  if (!room) throw ApiError.badRequest('This room is not available', { roomId: 'Room not found' });

  const adults = changes.adults ?? booking.guests.adults;
  const children = changes.children ?? booking.guests.children;
  if (adults + children > room.maxGuests) throw ApiError.badRequest(`This room sleeps up to ${room.maxGuests} guests`, { adults: `Up to ${room.maxGuests} guests` });
  if (adults !== booking.guests.adults || children !== booking.guests.children) {
    set['guests.adults'] = adults;
    set['guests.children'] = children;
    notes.push('guests');
  }

  if (changingStay) {
    if (!holding) throw ApiError.conflict('Only active bookings can change dates or room');
    if (isGuest && (booking.payment?.method === 'online' || booking.paymentStatus !== 'unpaid')) {
      throw ApiError.conflict('Paid bookings can\'t change dates online. Cancel and rebook, or contact the host.');
    }
    const checkIn = changes.checkIn ?? booking.checkIn;
    const checkOut = changes.checkOut ?? booking.checkOut;
    const nights = inv.assertStayDates(checkIn, checkOut, { allowPast: role === 'superadmin' });
    Object.assign(set, {
      checkIn, checkOut, nights, roomId: room._id, room: { name: room.name, type: room.type },
      'pricing.nightlyRate': room.basePrice, 'pricing.subtotal': room.basePrice * nights, 'pricing.total': room.basePrice * nights,
    });
    notes.push(`stay ${booking.checkIn}→${booking.checkOut} ⇒ ${checkIn}→${checkOut}${String(room._id) !== String(booking.roomId) ? `, room ${room.name}` : ''}`);
  }
  if (!isGuest && changes.total !== undefined && changes.total !== (set['pricing.total'] ?? booking.pricing.total)) {
    set['pricing.total'] = changes.total;
    notes.push('price');
  }
  if (!Object.keys(set).length) return booking;

  const history = historyEntry(auth, 'updated', notes.length ? `Changed: ${notes.join(', ')}` : undefined);
  if (!changingStay) {
    await Booking.updateOne({ _id: booking._id }, { $set: set, $push: { history } });
    return Booking.findById(booking._id);
  }

  // Swap the held nights in one transaction (old released, new taken) — fails cleanly if unavailable.
  await runInTransaction(async (session) => {
    const fresh = await Booking.findOne({ _id: booking._id, status: { $in: HOLDING_STATUSES } }).session(session);
    if (!fresh) throw ApiError.conflict('This booking was changed meanwhile — refresh and try again');
    if (fresh.inventoryHeld) await inv.releaseDates(fresh.roomId, fresh.checkIn, fresh.checkOut, session);
    try {
      await inv.holdNights(room, set.checkIn, set.checkOut, session);
    } catch (err) {
      if (!session && fresh.inventoryHeld) {
        const oldRoom = await Room.findById(fresh.roomId);
        if (oldRoom) await inv.holdNights(oldRoom, fresh.checkIn, fresh.checkOut).catch(() => logger.error(`Could not restore nights of ${fresh.reference}`));
      }
      throw err;
    }
    await Booking.updateOne({ _id: booking._id }, { $set: { ...set, inventoryHeld: true }, $push: { history } }, { session });
  });
  return Booking.findById(booking._id);
}

// Admin: set any status / payment status directly (e.g. data fixes). Keeps inventory consistent.
export async function adminSetStatus(booking, auth, { status, paymentStatus, reason }) {
  let updated = booking;
  if (status && status !== booking.status) {
    const wasHolding = booking.inventoryHeld;
    const willHold = HOLDING_STATUSES.includes(status);
    await runInTransaction(async (session) => {
      if (willHold && !wasHolding) {
        const room = await Room.findById(booking.roomId);
        if (!room) throw ApiError.conflict('The room of this booking no longer exists');
        await inv.holdNights(room, booking.checkIn, booking.checkOut, session);
      }
      await Booking.updateOne({ _id: booking._id }, {
        $set: {
          status,
          ...(willHold && !wasHolding && { inventoryHeld: true }),
          ...(status === 'confirmed' && { confirmedAt: new Date() }),
          ...(['cancelled', 'rejected'].includes(status) && { 'cancellation.at': new Date(), 'cancellation.by': auth.userId, 'cancellation.role': auth.role, 'cancellation.reason': reason }),
          holdExpiresAt: null,
        },
        $push: { history: historyEntry(auth, status, reason || `Status set to ${status} by Super Admin`) },
      }, { session });
      if (!willHold && wasHolding) await inv.releaseBooking(booking, session);
    });
    updated = await Booking.findById(booking._id);
  }
  if (paymentStatus && paymentStatus !== updated.paymentStatus) {
    if (updated.payment?.method === 'online' && updated.payment?.paymentIntentId) {
      throw ApiError.conflict('Stripe payments are synchronised automatically — use Refund instead');
    }
    const amountPaid = paymentStatus === 'paid' ? updated.pricing.total : paymentStatus === 'unpaid' ? 0 : updated.payment.amountPaid;
    await Booking.updateOne({ _id: booking._id }, {
      $set: { paymentStatus, 'payment.amountPaid': amountPaid, ...(paymentStatus === 'paid' && { 'payment.paidAt': new Date() }) },
      $push: { history: historyEntry(auth, 'payment', `Payment status set to ${paymentStatus}`) },
    });
    updated = await Booking.findById(booking._id);
  }
  return updated;
}

export async function adminDelete(booking) {
  const net = (booking.payment?.amountPaid || 0) - (booking.payment?.amountRefunded || 0);
  if (booking.payment?.method === 'online' && net > 0) {
    throw ApiError.conflict('Refund this booking\'s online payment before deleting it', { code: 'HAS_PAYMENT' });
  }
  await closeOpenPayment(booking);
  await runInTransaction(async (session) => {
    await inv.releaseBooking(booking, session);
    await Booking.deleteOne({ _id: booking._id }, { session });
  });
}

// ——— Lookup with ownership ———
export async function findForGuest(userId, reference) {
  const booking = await Booking.findOne({ reference: String(reference || '').toUpperCase(), guestUserId: userId });
  if (!booking) throw ApiError.notFound('Booking not found');
  return booking;
}

export async function findForTenant(tenantId, id) {
  if (!isId(id)) throw ApiError.notFound('Booking not found');
  const booking = await Booking.findOne({ _id: id, tenantId });
  if (!booking) throw ApiError.notFound('Booking not found');
  return booking;
}

export async function findAny(id) {
  const booking = isId(id) ? await Booking.findById(id) : await Booking.findOne({ reference: String(id || '').toUpperCase() });
  if (!booking) throw ApiError.notFound('Booking not found');
  return booking;
}

// ——— JSON shapes per audience ———
function base(b) {
  const net = (b.payment?.amountPaid || 0) - (b.payment?.amountRefunded || 0);
  return {
    id: b._id,
    reference: b.reference,
    property: { id: b.propertyId, ...b.property },
    room: { id: b.roomId, name: b.room?.name, type: b.room?.type },
    checkIn: b.checkIn,
    checkOut: b.checkOut,
    nights: b.nights,
    guests: b.guests,
    guest: b.guest,
    pricing: b.pricing,
    status: b.status,
    paymentStatus: b.paymentStatus,
    payment: {
      method: b.payment?.method,
      amountPaid: b.payment?.amountPaid || 0,
      amountRefunded: b.payment?.amountRefunded || 0,
      balanceDue: Math.max(0, (b.pricing?.total || 0) - net),
      paidAt: b.payment?.paidAt,
      refundedAt: b.payment?.refundedAt,
    },
    requiresApproval: b.requiresApproval,
    source: b.source,
    cancellation: b.cancellation?.at ? { at: b.cancellation.at, role: b.cancellation.role, reason: b.cancellation.reason, refundAmount: b.cancellation.refundAmount } : null,
    confirmedAt: b.confirmedAt,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
  };
}

export function toGuestJson(b) {
  const today = inv.todayLocal();
  const holding = HOLDING_STATUSES.includes(b.status);
  const upcoming = holding && b.checkIn > today;
  const payable = b.status === 'pending' && b.paymentStatus === 'pending' && b.payment?.stripeSessionUrl && b.holdExpiresAt > new Date();
  return {
    ...base(b),
    checkoutUrl: payable ? b.payment.stripeSessionUrl : null,
    holdExpiresAt: payable ? b.holdExpiresAt : null,
    history: (b.history || []).map((h) => ({ at: h.at, action: h.action, role: h.role })),
    permissions: {
      cancel: upcoming,
      editDetails: holding && b.checkIn >= today,
      changeDates: upcoming && b.payment?.method !== 'online' && b.paymentStatus === 'unpaid',
      pay: !!payable,
    },
    refundIfCancelled: upcoming ? guestRefund(b) : null,
  };
}

export function toOwnerJson(b, guestUser) {
  const today = inv.todayLocal();
  const holding = HOLDING_STATUSES.includes(b.status);
  return {
    ...base(b),
    ownerNote: b.ownerNote,
    guestAccount: guestUser ? { id: guestUser._id, email: guestUser.email, phone: guestUser.phone, since: guestUser.createdAt } : null,
    history: (b.history || []).map((h) => ({ at: h.at, action: h.action, role: h.role, note: h.note })),
    permissions: {
      confirm: b.status === 'pending' && b.paymentStatus !== 'pending',
      reject: b.status === 'pending',
      cancel: holding,
      complete: b.status === 'confirmed' && b.checkIn <= today,
      noShow: b.status === 'confirmed' && b.checkIn <= today,
      markPaid: b.payment?.method !== 'online' && ['unpaid', 'failed'].includes(b.paymentStatus) && !['rejected', 'expired'].includes(b.status),
      edit: holding,
    },
  };
}

export function toAdminJson(b, { guestUser, tenant } = {}) {
  return {
    ...toOwnerJson(b, guestUser),
    tenant: tenant ? { id: tenant._id, name: tenant.name } : { id: b.tenantId },
    guestUserId: b.guestUserId,
    holdExpiresAt: b.holdExpiresAt,
    inventoryHeld: b.inventoryHeld,
    stripe: { sessionId: b.payment?.stripeSessionId, paymentIntentId: b.payment?.paymentIntentId, failureReason: b.payment?.failureReason },
    permissions: { ...toOwnerJson(b).permissions, refund: (b.payment?.amountPaid || 0) > (b.payment?.amountRefunded || 0), delete: true },
  };
}

// ——— Lists ———
function scopeFilter(scope, today) {
  switch (scope) {
    case 'upcoming': return { status: { $in: HOLDING_STATUSES }, checkOut: { $gt: today } };
    case 'pending': return { status: 'pending' };
    case 'past': return { $or: [{ status: { $in: ['completed', 'no_show'] } }, { status: 'confirmed', checkOut: { $lte: today } }] };
    case 'cancelled': return { status: { $in: ['cancelled', 'rejected', 'expired'] } };
    default: return {};
  }
}

export async function listForGuest(userId, query) {
  await expireStaleHolds();
  const today = inv.todayLocal();
  const filter = { guestUserId: userId, ...scopeFilter(query.scope, today) };
  const sort = query.scope === 'upcoming' ? { checkIn: 1 } : { checkIn: -1 };
  const items = await Booking.find(filter).sort(sort).limit(200);
  const counts = await Booking.aggregate([
    { $match: { guestUserId: new mongoose.Types.ObjectId(String(userId)) } },
    { $group: { _id: null, all: { $sum: 1 }, upcoming: { $sum: { $cond: [{ $and: [{ $in: ['$status', HOLDING_STATUSES] }, { $gt: ['$checkOut', today] }] }, 1, 0] } } } },
  ]);
  return { items: items.map(toGuestJson), counts: { all: counts[0]?.all || 0, upcoming: counts[0]?.upcoming || 0 } };
}

async function listQuery(baseFilter, query) {
  await expireStaleHolds();
  const today = inv.todayLocal();
  const paging = parsePaging(query);
  const filter = { ...baseFilter, ...scopeFilter(query.scope, today) };
  if (query.status && query.status !== 'all') filter.status = query.status;
  if (query.paymentStatus && query.paymentStatus !== 'all') filter.paymentStatus = query.paymentStatus;
  if (query.propertyId && isId(query.propertyId)) filter.propertyId = query.propertyId;
  if (query.from && inv.isValidDate(query.from)) filter.checkOut = { ...(filter.checkOut || {}), $gt: query.from };
  if (query.to && inv.isValidDate(query.to)) filter.checkIn = { $lte: query.to };
  const rx = searchRegex(query.q);
  if (rx) {
    const or = [{ reference: rx }, { 'guest.firstName': rx }, { 'guest.lastName': rx }, { 'guest.email': rx }, { 'property.name': rx }];
    filter.$and = [...(filter.$and || []), { $or: or }];
  }
  const sort = parseSort(query.sort, ['createdAt', 'checkIn', 'checkOut', 'pricing.total'], query.scope === 'upcoming' ? { checkIn: 1 } : { createdAt: -1 });
  const [items, total, counts] = await Promise.all([
    Booking.find(filter).sort(sort).skip(paging.skip).limit(paging.limit),
    Booking.countDocuments(filter),
    Booking.aggregate([{ $match: baseFilter }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  return { items, total, paging, counts: Object.fromEntries(counts.map((c) => [c._id, c.n])) };
}

async function guestUsersFor(items) {
  const ids = [...new Set(items.map((b) => b.guestUserId).filter(Boolean).map(String))];
  const users = await User.find({ _id: { $in: ids } }).select('email phone createdAt').lean();
  return new Map(users.map((u) => [String(u._id), u]));
}

export async function listForOwner(tenantId, query) {
  const { items, total, paging, counts } = await listQuery({ tenantId: new mongoose.Types.ObjectId(String(tenantId)) }, query);
  const users = await guestUsersFor(items);
  return { ...pageResult(items.map((b) => toOwnerJson(b, users.get(String(b.guestUserId)))), total, paging), counts };
}

export async function listForAdmin(query) {
  const baseFilter = {};
  if (query.tenantId && isId(query.tenantId)) baseFilter.tenantId = new mongoose.Types.ObjectId(String(query.tenantId));
  if (query.guestUserId && isId(query.guestUserId)) baseFilter.guestUserId = new mongoose.Types.ObjectId(String(query.guestUserId));
  const { items, total, paging, counts } = await listQuery(baseFilter, query);
  const [users, tenants] = await Promise.all([
    guestUsersFor(items),
    Tenant.find({ _id: { $in: [...new Set(items.map((b) => String(b.tenantId)))] } }).select('name').lean(),
  ]);
  const tenantBy = new Map(tenants.map((t) => [String(t._id), t]));
  return {
    ...pageResult(items.map((b) => toAdminJson(b, { guestUser: users.get(String(b.guestUserId)), tenant: tenantBy.get(String(b.tenantId)) })), total, paging),
    counts,
  };
}

export async function ownerDetailJson(booking) {
  const guestUser = booking.guestUserId ? await User.findById(booking.guestUserId).select('email phone createdAt').lean() : null;
  return toOwnerJson(booking, guestUser);
}

export async function adminDetailJson(booking) {
  const [guestUser, tenant] = await Promise.all([
    booking.guestUserId ? User.findById(booking.guestUserId).select('email phone createdAt firstName lastName').lean() : null,
    Tenant.findById(booking.tenantId).select('name').lean(),
  ]);
  return toAdminJson(booking, { guestUser, tenant });
}

// Properties & rooms a booking can be moved to (owner/admin edit forms)
export async function roomsOfProperty(propertyId) {
  return Room.find({ propertyId }).select('name maxGuests basePrice quantity active').sort({ sortOrder: 1 }).lean();
}

// ——— Owner dashboard numbers ———
export async function ownerStats(tenantId) {
  await expireStaleHolds();
  const tid = new mongoose.Types.ObjectId(String(tenantId));
  const today = inv.todayLocal();
  const monthStart = `${today.slice(0, 7)}-01`;

  const in30 = inv.addDays(today, 30);
  const shiftMonth = (ym, n) => {
    const d = new Date(`${ym}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + n);
    return d.toISOString().slice(0, 7);
  };
  const yearAgo = `${shiftMonth(today.slice(0, 7), -11)}-01`;
  const kept = ['confirmed', 'completed', 'no_show'];

  const [monthAgg, monthCount, arrivals, departures, units, booked30, byMonth, pending] = await Promise.all([
    Booking.aggregate([{ $match: { tenantId: tid, status: { $in: kept }, checkIn: { $gte: monthStart, $lt: `${shiftMonth(today.slice(0, 7), 1)}-01` } } }, { $group: { _id: null, revenue: { $sum: '$pricing.total' } } }]),
    Booking.countDocuments({ tenantId: tid, createdAt: { $gte: new Date(`${monthStart}T00:00:00Z`) }, status: { $nin: ['expired'] } }),
    Booking.find({ tenantId: tid, status: { $in: HOLDING_STATUSES }, checkIn: { $gte: today, $lte: inv.addDays(today, 7) } }).sort({ checkIn: 1 }).limit(6),
    Booking.find({ tenantId: tid, status: 'confirmed', checkOut: { $gte: today, $lte: inv.addDays(today, 7) } }).sort({ checkOut: 1 }).limit(6),
    Room.aggregate([{ $match: { tenantId: tid, active: true } }, { $group: { _id: null, n: { $sum: '$quantity' } } }]),
    RoomNight.aggregate([{ $match: { tenantId: tid, date: { $gte: today, $lt: in30 } } }, { $group: { _id: null, n: { $sum: '$booked' } } }]),
    Booking.aggregate([
      { $match: { tenantId: tid, status: { $in: kept }, checkIn: { $gte: yearAgo } } },
      { $group: { _id: { $substrBytes: ['$checkIn', 0, 7] }, revenue: { $sum: '$pricing.total' } } },
    ]),
    Booking.countDocuments({ tenantId: tid, status: 'pending' }),
  ]);
  const capacity = (units[0]?.n || 0) * 30;
  const revenueMonth = monthAgg[0]?.revenue || 0;
  const months = Array.from({ length: 12 }, (_, i) => shiftMonth(yearAgo.slice(0, 7), i));
  const revBy = new Map(byMonth.map((m) => [m._id, m.revenue]));
  const shape = (b) => ({ id: b._id, reference: b.reference, guest: `${b.guest.firstName} ${b.guest.lastName}`, property: b.property?.name, room: b.room?.name, checkIn: b.checkIn, checkOut: b.checkOut, status: b.status, guests: b.guests.adults + b.guests.children });
  return {
    stats: {
      revenueMonth,
      bookingsMonth: monthCount,
      occupancyRate: capacity ? Math.min(100, Math.round(((booked30[0]?.n || 0) / capacity) * 100)) : 0,
      directShare: monthCount || revenueMonth ? 100 : 0, // every Domia booking is direct (OTA sync comes later)
      commissionSaved: Math.round(revenueMonth * 0.15), // vs a typical 15% OTA commission
      pendingRequests: pending,
    },
    revenueByMonth: months.map((m) => revBy.get(m) || 0),
    upcomingArrivals: arrivals.map(shape),
    upcomingDepartures: departures.map(shape),
  };
}
