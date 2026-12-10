import { Router } from 'express';
import * as svc from './booking.service.js';
import * as pay from './booking.payments.js';
import * as schemas from './booking.schemas.js';
import validate from '../../middleware/validate.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { authLimiter } from '../../middleware/rateLimit.js';

// /api/account — a visitor's own bookings. Every lookup is scoped to req.auth.userId.
const router = Router();
router.use(authenticate, requireRole('guest'));

router.get('/bookings', async (req, res) => res.json(await svc.listForGuest(req.auth.userId, req.query)));

router.post('/bookings', authLimiter, validate(schemas.createBookingSchema), async (req, res) => {
  const { booking, checkoutUrl } = await svc.createForGuest(req.auth, req.body);
  res.status(201).json({ booking: svc.toGuestJson(booking), checkoutUrl });
});

router.get('/bookings/:reference', async (req, res) => {
  const booking = await svc.findForGuest(req.auth.userId, req.params.reference);
  res.json({ booking: svc.toGuestJson(booking) });
});

// Back from Stripe: confirm the payment with Stripe server-side (the URL itself proves nothing).
router.post('/bookings/:reference/sync', validate(schemas.syncSchema), async (req, res) => {
  const booking = await svc.findForGuest(req.auth.userId, req.params.reference);
  res.json({ booking: svc.toGuestJson(await pay.syncSession(booking, req.body.sessionId)) });
});

router.patch('/bookings/:reference', validate(schemas.guestUpdateSchema), async (req, res) => {
  const booking = await svc.findForGuest(req.auth.userId, req.params.reference);
  res.json({ booking: svc.toGuestJson(await svc.modify(booking, req.body, req.auth, { role: 'guest' })) });
});

router.post('/bookings/:reference/cancel', validate(schemas.cancelSchema), async (req, res) => {
  const booking = await svc.findForGuest(req.auth.userId, req.params.reference);
  const result = await svc.guestCancel(booking, req.auth, req.body.reason);
  res.json({ booking: svc.toGuestJson(result.booking), refund: result.refund, refundError: result.refundError });
});

export default router;
