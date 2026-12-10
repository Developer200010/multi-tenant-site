import { Router } from 'express';
import * as svc from './booking.service.js';
import * as schemas from './booking.schemas.js';
import validate from '../../middleware/validate.js';
import { audit } from '../../utils/audit.js';
import Property from '../../models/Property.js';
import ApiError from '../../utils/ApiError.js';

// /api/owner/bookings — owner auth, tenant scope and plan access are applied by the parent router.
// Every booking is loaded with { tenantId: req.tenantId }: other owners' bookings are simply "not found".
const router = Router();

router.get('/', async (req, res) => res.json(await svc.listForOwner(req.tenantId, req.query)));

router.get('/stats', async (req, res) => res.json(await svc.ownerStats(req.tenantId)));

// Rooms of one of the owner's properties (for the "change room" select)
router.get('/rooms', async (req, res) => {
  const property = /^[a-f\d]{24}$/i.test(String(req.query.propertyId)) && await Property.exists({ _id: req.query.propertyId, tenantId: req.tenantId });
  if (!property) throw ApiError.notFound('Property not found');
  res.json({ rooms: await svc.roomsOfProperty(req.query.propertyId) });
});

const one = Router({ mergeParams: true });
one.use(async (req, res, next) => {
  req.booking = await svc.findForTenant(req.tenantId, req.params.bookingId);
  next();
});
router.use('/:bookingId', one);

one.get('/', async (req, res) => res.json({ booking: await svc.ownerDetailJson(req.booking) }));

one.patch('/', validate(schemas.hostUpdateSchema), async (req, res) => {
  const booking = await svc.modify(req.booking, req.body, req.auth, { role: 'owner' });
  audit(req, 'booking.update', { targetType: 'booking', targetId: booking._id, targetLabel: booking.reference, meta: { fields: Object.keys(req.body) } });
  res.json({ booking: await svc.ownerDetailJson(booking) });
});

const ACTIONS = { confirm: 'confirm', reject: 'reject', cancel: 'cancel', complete: 'complete', 'no-show': 'no_show' };

one.post('/mark-paid', validate(schemas.actionSchema), async (req, res) => {
  const booking = await svc.markPaid(req.booking, req.auth, req.body.amount);
  audit(req, 'booking.markPaid', { targetType: 'booking', targetId: booking._id, targetLabel: booking.reference });
  res.json({ booking: await svc.ownerDetailJson(booking) });
});

one.post('/:action', validate(schemas.actionSchema), async (req, res) => {
  const action = ACTIONS[req.params.action];
  if (!action) throw ApiError.notFound('Unknown action');
  // Owners cancel/reject with a full refund (no partial refunds from the owner panel)
  const result = await svc.act(req.booking, action, req.auth, { reason: req.body.reason });
  audit(req, `booking.${action}`, { targetType: 'booking', targetId: result.booking._id, targetLabel: result.booking.reference, meta: { reason: req.body.reason, refund: result.refund } });
  res.json({ booking: await svc.ownerDetailJson(result.booking), refund: result.refund, refundError: result.refundError });
});

export default router;
