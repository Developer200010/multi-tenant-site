import { Router } from 'express';
import { z } from 'zod';
import User from '../../models/User.js';
import Booking, { HOLDING_STATUSES } from '../../models/Booking.js';
import ApiError from '../../utils/ApiError.js';
import validate from '../../middleware/validate.js';
import { audit } from '../../utils/audit.js';
import { consentFlag, consentSummary } from '../legal/legal.service.js';
import { searchRegex, parsePaging, pageResult, parseSort } from '../../utils/query.js';
import { email, password, name, phoneCountry } from '../auth/auth.schemas.js';
import { assertEmailFree, assertPhoneFree } from '../auth/auth.service.js';
import { refinePhone } from '../../utils/phone.js';
import { toAdminJson } from '../booking/booking.service.js';

// Guest (traveller / visitor) accounts — full CRUD for the Super Admin.
const router = Router();

const row = (u, stats) => ({
  id: u._id, firstName: u.firstName, lastName: u.lastName, email: u.email, phone: u.phone, phoneCountry: u.phoneCountry,
  status: u.status, language: u.language, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt, consent: consentFlag(u),
  bookings: stats || { total: 0, upcoming: 0, spent: 0 },
});

async function bookingStats(userIds) {
  const today = new Date().toISOString().slice(0, 10);
  const rows = await Booking.aggregate([
    { $match: { guestUserId: { $in: userIds } } },
    {
      $group: {
        _id: '$guestUserId',
        total: { $sum: 1 },
        upcoming: { $sum: { $cond: [{ $and: [{ $in: ['$status', HOLDING_STATUSES] }, { $gt: ['$checkOut', today] }] }, 1, 0] } },
        spent: { $sum: { $subtract: ['$payment.amountPaid', '$payment.amountRefunded'] } },
      },
    },
  ]);
  return new Map(rows.map((r) => [String(r._id), { total: r.total, upcoming: r.upcoming, spent: r.spent }]));
}

async function loadGuest(id) {
  if (!/^[a-f\d]{24}$/i.test(String(id))) throw ApiError.notFound('Traveller not found');
  const user = await User.findOne({ _id: id, role: 'guest' });
  if (!user) throw ApiError.notFound('Traveller not found');
  return user;
}

router.get('/', async (req, res) => {
  const paging = parsePaging(req.query);
  const filter = { role: 'guest' };
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  const rx = searchRegex(req.query.q);
  if (rx) filter.$or = [{ email: rx }, { firstName: rx }, { lastName: rx }, { phone: rx }];
  const [items, total] = await Promise.all([
    User.find(filter).sort(parseSort(req.query.sort, ['createdAt', 'email', 'lastLoginAt'])).skip(paging.skip).limit(paging.limit).lean(),
    User.countDocuments(filter),
  ]);
  const stats = await bookingStats(items.map((u) => u._id));
  res.json(pageResult(items.map((u) => row(u, stats.get(String(u._id)))), total, paging));
});

const createSchema = z.object({
  firstName: name,
  lastName: name,
  email,
  password,
  phone: z.string().trim().max(30).optional(),
  phoneCountry: phoneCountry.optional(),
  language: z.enum(['it', 'en']).default('it'),
}).superRefine((d, ctx) => { if (d.phone) refinePhone(d, ctx, { required: false }); });

const updateSchema = z.object({
  firstName: name.optional(),
  lastName: name.optional(),
  email: email.optional(),
  password: z.union([password, z.literal('')]).optional().transform((v) => v || undefined),
  phone: z.string().trim().max(30).optional(),
  phoneCountry: phoneCountry.optional(),
  language: z.enum(['it', 'en']).optional(),
  status: z.enum(['active', 'suspended']).optional(),
}).superRefine((d, ctx) => { if (d.phone) refinePhone(d, ctx, { required: false }); });

router.post('/', validate(createSchema), async (req, res) => {
  await assertEmailFree(req.body.email);
  await assertPhoneFree(req.body.phone);
  const user = new User({
    role: 'guest', tenantId: null, firstName: req.body.firstName, lastName: req.body.lastName, email: req.body.email,
    phone: req.body.phone || undefined, phoneCountry: req.body.phone ? req.body.phoneCountry : undefined, language: req.body.language,
  });
  await user.setPassword(req.body.password);
  await user.save();
  audit(req, 'traveller.create', { targetType: 'user', targetId: user._id, targetLabel: user.email });
  res.status(201).json({ traveller: row(user.toObject()) });
});

// Profile + every booking of the traveller
router.get('/:id', async (req, res) => {
  const user = await loadGuest(req.params.id);
  const [bookings, stats, consent] = await Promise.all([
    Booking.find({ guestUserId: user._id }).sort({ checkIn: -1 }).limit(200),
    bookingStats([user._id]),
    consentSummary(user.toObject()),
  ]);
  res.json({
    traveller: row(user.toObject(), stats.get(String(user._id))),
    bookings: bookings.map((b) => toAdminJson(b, { guestUser: user })),
    consent,
  });
});

router.get('/:id/consent', async (req, res) => {
  const user = await loadGuest(req.params.id);
  res.json(await consentSummary(user.toObject()));
});

router.patch('/:id', validate(updateSchema), async (req, res) => {
  const user = await loadGuest(req.params.id);
  const data = req.body;
  if (data.email && data.email !== user.email) await assertEmailFree(data.email, user._id);
  if (data.phone) await assertPhoneFree(data.phone, user._id);
  for (const key of ['firstName', 'lastName', 'email', 'language']) if (data[key] !== undefined) user[key] = data[key];
  if (data.phone !== undefined) {
    user.phone = data.phone || undefined;
    user.phoneCountry = data.phone ? data.phoneCountry : undefined;
  }
  if (data.password) {
    await user.setPassword(data.password);
    user.tokenVersion += 1;
  }
  if (data.status && data.status !== user.status) {
    user.status = data.status;
    if (data.status === 'suspended') user.tokenVersion += 1; // signs them out everywhere
  }
  await user.save();
  const changed = Object.keys(data).filter((k) => data[k] !== undefined);
  const action = changed.length === 1 && changed[0] === 'status' ? `traveller.${data.status === 'suspended' ? 'suspend' : 'activate'}` : 'traveller.update';
  audit(req, action, { targetType: 'user', targetId: user._id, targetLabel: user.email, meta: { changed: changed.map((k) => (k === 'password' ? 'password (reset)' : k)) } });
  const stats = await bookingStats([user._id]);
  res.json({ traveller: row(user.toObject(), stats.get(String(user._id))), id: user._id, status: user.status });
});

// Upcoming stays must be cancelled first; past bookings are kept for the hosts' records
// (guest name/email stay on the booking) and unlinked from the deleted account.
router.delete('/:id', async (req, res) => {
  const user = await loadGuest(req.params.id);
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = await Booking.countDocuments({ guestUserId: user._id, status: { $in: HOLDING_STATUSES }, checkOut: { $gt: today } });
  if (upcoming) {
    throw ApiError.conflict(`This traveller has ${upcoming} upcoming booking(s). Cancel them before deleting the account.`, { code: 'HAS_BOOKINGS', count: upcoming });
  }
  const unlinked = await Booking.updateMany({ guestUserId: user._id }, { $set: { guestUserId: null } });
  await user.deleteOne();
  audit(req, 'traveller.delete', { targetType: 'user', targetId: user._id, targetLabel: user.email, meta: { bookingsKept: unlinked.modifiedCount } });
  res.status(204).end();
});

export default router;
