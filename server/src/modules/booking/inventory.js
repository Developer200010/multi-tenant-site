import RoomNight from '../../models/RoomNight.js';
import Booking from '../../models/Booking.js';
import ApiError from '../../utils/ApiError.js';
import env from '../../config/env.js';

// ——— Dates (YYYY-MM-DD strings; a "night" is identified by the date it starts) ———
export const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_NIGHTS = 60;
export const MAX_ADVANCE_DAYS = 730;

const toUtc = (iso) => new Date(`${iso}T00:00:00Z`);
export const addDays = (iso, n) => {
  const d = toUtc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const diffDays = (from, to) => Math.round((toUtc(to) - toUtc(from)) / 86_400_000);
export const isValidDate = (iso) => DATE_RX.test(iso || '') && toUtc(iso).toISOString().slice(0, 10) === iso;

// Today in the platform's time zone (Italy), so "today" matches what the guest sees.
export const todayLocal = () => new Intl.DateTimeFormat('en-CA', { timeZone: env.timeZone }).format(new Date());

export function nightsBetween(checkIn, checkOut) {
  const out = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) out.push(d);
  return out;
}

// Throws 400 with field errors for impossible stays. `allowPast` lets admins record past stays.
export function assertStayDates(checkIn, checkOut, { allowPast = false } = {}) {
  if (!isValidDate(checkIn)) throw ApiError.badRequest('Choose a valid check-in date', { checkIn: 'Invalid date' });
  if (!isValidDate(checkOut)) throw ApiError.badRequest('Choose a valid check-out date', { checkOut: 'Invalid date' });
  const nights = diffDays(checkIn, checkOut);
  if (nights < 1) throw ApiError.badRequest('Check-out must be after check-in', { checkOut: 'Check-out must be after check-in' });
  if (nights > MAX_NIGHTS) throw ApiError.badRequest(`Stays can be at most ${MAX_NIGHTS} nights`, { checkOut: `At most ${MAX_NIGHTS} nights` });
  const today = todayLocal();
  if (!allowPast && checkIn < today) throw ApiError.badRequest('Check-in cannot be in the past', { checkIn: 'Check-in cannot be in the past' });
  if (diffDays(today, checkIn) > MAX_ADVANCE_DAYS) throw ApiError.badRequest('Bookings open up to 2 years ahead', { checkIn: 'Too far in the future' });
  return nights;
}

export const unavailable = () => new ApiError(409, 'Sorry — this room is no longer available for these dates. Please choose other dates or another room.', { code: 'UNAVAILABLE' });

// Takes one unit of `room` for every night of the stay. Each night is a conditional atomic increment
// (only while booked < quantity); a full night makes the upsert collide with the unique index → unavailable.
// With a session the whole hold is one transaction; without one, partial holds are undone here.
export async function holdNights(room, checkIn, checkOut, session = null) {
  const dates = nightsBetween(checkIn, checkOut);
  const taken = [];
  try {
    for (const date of dates) {
      // eslint-disable-next-line no-await-in-loop
      await RoomNight.findOneAndUpdate(
        { roomId: room._id, date, booked: { $lt: room.quantity } },
        { $inc: { booked: 1 }, $setOnInsert: { tenantId: room.tenantId, propertyId: room.propertyId } },
        { upsert: true, returnDocument: 'after', session },
      );
      taken.push(date);
    }
  } catch (err) {
    if (!session && taken.length) await RoomNight.updateMany({ roomId: room._id, date: { $in: taken } }, { $inc: { booked: -1 } });
    if (err.code === 11000) throw unavailable();
    throw err;
  }
}

export async function releaseDates(roomId, checkIn, checkOut, session = null) {
  await RoomNight.updateMany(
    { roomId, date: { $in: nightsBetween(checkIn, checkOut) }, booked: { $gt: 0 } },
    { $inc: { booked: -1 } },
    { session },
  );
}

// Releases a booking's nights exactly once (inventoryHeld flips true → false atomically).
export async function releaseBooking(booking, session = null) {
  const claimed = await Booking.findOneAndUpdate(
    { _id: booking._id, inventoryHeld: true },
    { $set: { inventoryHeld: false } },
    { session, returnDocument: 'after' },
  );
  if (!claimed) return false;
  await releaseDates(claimed.roomId, claimed.checkIn, claimed.checkOut, session);
  booking.inventoryHeld = false;
  return true;
}

// Free units per room for a stay: quantity minus the busiest night in the range.
export async function availability(rooms, checkIn, checkOut, { excludeBooking } = {}) {
  const dates = nightsBetween(checkIn, checkOut);
  const nights = await RoomNight.find({ roomId: { $in: rooms.map((r) => r._id) }, date: { $in: dates } }).lean();
  const peak = new Map();
  for (const n of nights) {
    let booked = n.booked;
    // When editing a booking, its own nights don't count against it
    if (excludeBooking?.inventoryHeld && String(excludeBooking.roomId) === String(n.roomId)
      && n.date >= excludeBooking.checkIn && n.date < excludeBooking.checkOut) booked -= 1;
    peak.set(String(n.roomId), Math.max(peak.get(String(n.roomId)) || 0, booked));
  }
  return new Map(rooms.map((r) => [String(r._id), Math.max(0, r.quantity - (peak.get(String(r._id)) || 0))]));
}
