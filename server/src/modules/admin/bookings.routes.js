import { Router } from 'express';
import * as svc from '../booking/booking.service.js';
import * as schemas from '../booking/booking.schemas.js';
import validate from '../../middleware/validate.js';
import { audit } from '../../utils/audit.js';
import Property from '../../models/Property.js';
import Tenant from '../../models/Tenant.js';
import User from '../../models/User.js';
import ApiError from '../../utils/ApiError.js';
import { searchRegex } from '../../utils/query.js';

// /api/admin/bookings — platform-wide, unrestricted (Super Admin only, enforced by the admin router).
const router = Router();

const label = (b) => `${b.reference} · ${b.guest?.firstName} ${b.guest?.lastName}`;

router.get('/', async (req, res) => res.json(await svc.listForAdmin(req.query)));

// Pickers for the "new booking" form
router.get('/options/properties', async (req, res) => {
  const rx = searchRegex(req.query.q);
  const props = await Property.find(rx ? { $or: [{ name: rx }, { 'address.city': rx }] } : {}).select('name tenantId address.city status').sort({ name: 1 }).limit(25).lean();
  const tenants = await Tenant.find({ _id: { $in: props.map((p) => p.tenantId) } }).select('name').lean();
  const tBy = new Map(tenants.map((t) => [String(t._id), t.name]));
  res.json({ items: props.map((p) => ({ id: p._id, name: p.name, city: p.address?.city, status: p.status, tenant: tBy.get(String(p.tenantId)) })) });
});

router.get('/options/rooms', async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(String(req.query.propertyId))) throw ApiError.badRequest('Choose a property');
  res.json({ rooms: await svc.roomsOfProperty(req.query.propertyId) });
});

router.get('/options/travellers', async (req, res) => {
  const rx = searchRegex(req.query.q);
  const users = await User.find({ role: 'guest', ...(rx && { $or: [{ email: rx }, { firstName: rx }, { lastName: rx }] }) })
    .select('firstName lastName email phone').sort({ createdAt: -1 }).limit(20).lean();
  res.json({ items: users.map((u) => ({ id: u._id, firstName: u.firstName, lastName: u.lastName, email: u.email, phone: u.phone })) });
});

router.post('/', validate(schemas.adminCreateSchema), async (req, res) => {
  const booking = await svc.createByAdmin(req.auth, req.body);
  audit(req, 'booking.create', { targetType: 'booking', targetId: booking._id, targetLabel: label(booking), meta: { property: booking.property?.name } });
  res.status(201).json({ booking: await svc.adminDetailJson(booking) });
});

const one = Router({ mergeParams: true });
one.use(async (req, res, next) => {
  req.booking = await svc.findAny(req.params.bookingId);
  next();
});
router.use('/:bookingId', one);

one.get('/', async (req, res) => res.json({ booking: await svc.adminDetailJson(req.booking) }));

one.patch('/', validate(schemas.hostUpdateSchema), async (req, res) => {
  const booking = await svc.modify(req.booking, req.body, req.auth, { role: 'superadmin' });
  audit(req, 'booking.update', { targetType: 'booking', targetId: booking._id, targetLabel: label(booking), meta: { fields: Object.keys(req.body) } });
  res.json({ booking: await svc.adminDetailJson(booking) });
});

one.post('/status', validate(schemas.adminStatusSchema), async (req, res) => {
  const before = { status: req.booking.status, paymentStatus: req.booking.paymentStatus };
  const booking = await svc.adminSetStatus(req.booking, req.auth, req.body);
  audit(req, 'booking.status', { targetType: 'booking', targetId: booking._id, targetLabel: label(booking), meta: { before, after: { status: booking.status, paymentStatus: booking.paymentStatus }, reason: req.body.reason } });
  res.json({ booking: await svc.adminDetailJson(booking) });
});

one.post('/refund', validate(schemas.refundSchema), async (req, res) => {
  const booking = await svc.adminRefund(req.booking, req.auth, req.body.amount, req.body.note);
  audit(req, 'booking.refund', { targetType: 'booking', targetId: booking._id, targetLabel: label(booking), meta: { amount: req.body.amount ?? 'remaining' } });
  res.json({ booking: await svc.adminDetailJson(booking) });
});

one.post('/mark-paid', validate(schemas.actionSchema), async (req, res) => {
  const booking = await svc.markPaid(req.booking, req.auth, req.body.amount);
  audit(req, 'booking.markPaid', { targetType: 'booking', targetId: booking._id, targetLabel: label(booking) });
  res.json({ booking: await svc.adminDetailJson(booking) });
});

const ACTIONS = { confirm: 'confirm', reject: 'reject', cancel: 'cancel', complete: 'complete', 'no-show': 'no_show' };
one.post('/:action', validate(schemas.actionSchema), async (req, res) => {
  const action = ACTIONS[req.params.action];
  if (!action) throw ApiError.notFound('Unknown action');
  const result = await svc.act(req.booking, action, req.auth, { reason: req.body.reason, refundAmount: req.body.refundAmount });
  audit(req, `booking.${action}`, { targetType: 'booking', targetId: result.booking._id, targetLabel: label(result.booking), meta: { reason: req.body.reason, refund: result.refund } });
  res.json({ booking: await svc.adminDetailJson(result.booking), refund: result.refund, refundError: result.refundError });
});

one.delete('/', async (req, res) => {
  await svc.adminDelete(req.booking);
  audit(req, 'booking.delete', { targetType: 'booking', targetId: req.booking._id, targetLabel: label(req.booking), meta: { status: req.booking.status, property: req.booking.property?.name } });
  res.status(204).end();
});

export default router;
