import Booking from '../../models/Booking.js';
import Room from '../../models/Room.js';
import env from '../../config/env.js';
import logger from '../../utils/logger.js';
import { getStripe, stripeEnabled, idOf, checkoutLook } from '../../config/stripe.js';
import { runInTransaction } from '../../utils/transaction.js';
import * as inv from './inventory.js';

// Online payment of bookings with Stripe Checkout (mode "payment").
// Booking + payment state only changes from Stripe data fetched or received server-side.

export const historyEntry = (auth, action, note) => ({
  at: new Date(), actorId: auth?.userId, role: auth?.role || 'system', action, ...(note && { note: String(note).slice(0, 500) }),
});

// Texts shown on the Stripe page, in the guest's language
const COPY = {
  en: {
    nights: (n) => `${n} night${n === 1 ? '' : 's'}`, guests: (n) => `${n} guest${n === 1 ? '' : 's'}`,
    hold: (m) => `Your room is held for ${m} minutes while you pay. You will return to Domia to see your confirmation.`,
  },
  it: {
    nights: (n) => `${n} nott${n === 1 ? 'e' : 'i'}`, guests: (n) => `${n} ospit${n === 1 ? 'e' : 'i'}`,
    hold: (m) => `La camera è bloccata per ${m} minuti durante il pagamento. Tornerai su Domia per vedere la conferma.`,
  },
};
const day = (iso, lng) => new Intl.DateTimeFormat(lng === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${iso}T00:00:00Z`));

export async function createCheckoutSession(booking, { language } = {}) {
  const stripe = getStripe();
  const lng = language === 'it' ? 'it' : 'en';
  const c = COPY[lng];
  const expiresAt = Math.floor(Date.now() / 1000) + env.bookingHoldMinutes * 60 + 60;
  const metadata = { kind: 'booking', bookingId: String(booking._id), reference: booking.reference, tenantId: String(booking.tenantId) };
  const guests = (booking.guests?.adults || 0) + (booking.guests?.children || 0);
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    ...checkoutLook({ language: lng }),
    allowed_payment_method_types: ['card'], // cards + Apple Pay / Google Pay / Link; hides unrelated local methods
    custom_text: { submit: { message: c.hold(env.bookingHoldMinutes) } },
    customer_email: booking.guest.email,
    client_reference_id: String(booking._id),
    line_items: [{
      quantity: 1,
      price_data: {
        currency: booking.pricing.currency || 'eur',
        unit_amount: booking.pricing.total,
        product_data: {
          name: booking.property.name,
          description: [booking.room.name, `${day(booking.checkIn, lng)} → ${day(booking.checkOut, lng)}`, c.nights(booking.nights), c.guests(guests), `Ref. ${booking.reference}`].join(' · '),
          ...(booking.property.cover?.startsWith('http') && { images: [booking.property.cover] }),
        },
      },
    }],
    metadata,
    payment_intent_data: { metadata, description: `Booking ${booking.reference}` },
    expires_at: expiresAt,
    success_url: `${env.clientUrl}/book/confirmation/${booking.reference}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.clientUrl}/book/confirmation/${booking.reference}?canceled=1`,
  }, { idempotencyKey: `booking-checkout-${booking._id}` });

  await Booking.updateOne({ _id: booking._id }, {
    'payment.stripeSessionId': session.id,
    'payment.stripeSessionUrl': session.url,
    holdExpiresAt: new Date(expiresAt * 1000 + 5 * 60_000), // small grace after Stripe's own expiry
  });
  booking.payment.stripeSessionId = session.id;
  booking.payment.stripeSessionUrl = session.url;
  return session;
}

async function findForSession(session) {
  const id = session.metadata?.bookingId;
  if (id && /^[a-f\d]{24}$/i.test(id)) {
    const b = await Booking.findById(id);
    if (b) return b;
  }
  return Booking.findOne({ 'payment.stripeSessionId': session.id });
}

// checkout.session.completed / async_payment_succeeded (also used by the return-page sync and the stale sweep)
export async function handleCheckoutCompleted(session) {
  if (session.payment_status !== 'paid') return null; // async methods: wait for async_payment_succeeded
  const booking = await findForSession(session);
  if (!booking) {
    logger.warn(`Paid checkout ${session.id} has no booking`);
    return null;
  }
  if (['paid', 'partially_refunded', 'refunded'].includes(booking.paymentStatus)) return booking; // already applied

  const paid = {
    'payment.amountPaid': session.amount_total,
    'payment.paymentIntentId': idOf(session.payment_intent),
    'payment.paidAt': new Date(),
    paymentStatus: 'paid',
    holdExpiresAt: null,
  };

  // Normal case: the booking is still holding its rooms
  if (booking.status === 'pending' && booking.inventoryHeld) {
    const status = booking.requiresApproval ? 'pending' : 'confirmed';
    const updated = await Booking.findOneAndUpdate(
      { _id: booking._id, paymentStatus: { $in: ['pending', 'failed', 'unpaid'] } },
      {
        $set: { ...paid, status, ...(status === 'confirmed' && { confirmedAt: new Date() }) },
        $push: { history: { $each: [historyEntry(null, 'paid', `Paid online ${(session.amount_total / 100).toFixed(2)} ${session.currency?.toUpperCase()}`), ...(status === 'confirmed' ? [historyEntry(null, 'confirmed')] : [])] } },
      },
      { returnDocument: 'after' },
    );
    return updated || Booking.findById(booking._id);
  }

  // Paid after the hold lapsed (late webhook): take the rooms again if still free, otherwise refund.
  const room = await Room.findById(booking.roomId);
  try {
    if (!room) throw inv.unavailable();
    await runInTransaction(async (s) => {
      await inv.holdNights(room, booking.checkIn, booking.checkOut, s);
      await Booking.updateOne({ _id: booking._id }, {
        $set: { ...paid, inventoryHeld: true, status: booking.requiresApproval ? 'pending' : 'confirmed', confirmedAt: new Date() },
        $push: { history: historyEntry(null, 'paid', 'Payment received after the hold expired — rooms re-reserved') },
      }, { session: s });
    });
  } catch (err) {
    if (err.statusCode !== 409) throw err;
    await Booking.updateOne({ _id: booking._id }, { $set: { ...paid, status: 'cancelled', 'cancellation.at': new Date(), 'cancellation.role': 'system', 'cancellation.reason': 'Room no longer available when payment arrived' } });
    const fresh = await Booking.findById(booking._id);
    await refundBooking(fresh, fresh.payment.amountPaid, null, 'Automatic refund: room no longer available');
  }
  return Booking.findById(booking._id);
}

export async function markExpired(booking, { paymentStatus = 'unpaid', note = 'Payment not completed in time' } = {}) {
  await runInTransaction(async (s) => {
    const updated = await Booking.findOneAndUpdate(
      { _id: booking._id, status: 'pending', paymentStatus: { $in: ['pending', 'failed'] } },
      { $set: { status: 'expired', paymentStatus, holdExpiresAt: null }, $push: { history: historyEntry(null, 'expired', note) } },
      { session: s, returnDocument: 'after' },
    );
    if (updated) await inv.releaseBooking(updated, s);
  });
}

export async function handleCheckoutExpired(session) {
  const booking = await findForSession(session);
  if (booking?.status === 'pending' && booking.paymentStatus === 'pending') await markExpired(booking);
}

export async function handleCheckoutFailed(session) {
  const booking = await findForSession(session);
  if (booking?.status === 'pending') await markExpired(booking, { paymentStatus: 'failed', note: 'Payment failed' });
}

// charge.refunded → mirror refunded amount (Stripe's total is authoritative)
export async function handleChargeRefunded(charge) {
  const piId = idOf(charge.payment_intent);
  if (!piId) return;
  const booking = await Booking.findOne({ 'payment.paymentIntentId': piId });
  if (!booking) return;
  const refunded = charge.amount_refunded || 0;
  const status = refunded >= booking.payment.amountPaid ? 'refunded' : refunded > 0 ? 'partially_refunded' : booking.paymentStatus;
  await Booking.updateOne({ _id: booking._id }, { 'payment.amountRefunded': refunded, 'payment.refundedAt': new Date(), paymentStatus: status });
}

// Refunds `amount` cents of an online payment (no-op for unpaid / pay-at-property bookings).
// Returns the refunded amount. Local state is updated immediately; the charge.refunded webhook confirms it.
export async function refundBooking(booking, amount, auth = null, note = '') {
  const paid = booking.payment?.amountPaid || 0;
  const already = booking.payment?.amountRefunded || 0;
  const value = Math.min(Math.max(0, Math.round(amount || 0)), paid - already);
  if (!value) return 0;
  if (booking.payment.method === 'online' && booking.payment.paymentIntentId) {
    await getStripe().refunds.create(
      { payment_intent: booking.payment.paymentIntentId, amount: value, metadata: { bookingId: String(booking._id), reference: booking.reference } },
      { idempotencyKey: `booking-refund-${booking._id}-${already}-${value}` },
    );
  }
  const total = already + value;
  await Booking.updateOne({ _id: booking._id }, {
    $set: {
      'payment.amountRefunded': total,
      'payment.refundedAt': new Date(),
      paymentStatus: total >= paid ? 'refunded' : 'partially_refunded',
      'cancellation.refundAmount': total,
    },
    $push: { history: historyEntry(auth, 'refunded', `${(value / 100).toFixed(2)} ${(booking.pricing.currency || 'eur').toUpperCase()}${note ? ` — ${note}` : ''}`) },
  });
  return value;
}

// A pending online booking whose hold ran out: Stripe decides whether it was paid in the meantime.
export async function expireOrRecover(booking) {
  const sessionId = booking.payment?.stripeSessionId;
  if (!sessionId || !stripeEnabled()) return markExpired(booking);
  const stripe = getStripe();
  let session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.status === 'open') {
    session = await stripe.checkout.sessions.expire(sessionId).catch(() => stripe.checkout.sessions.retrieve(sessionId));
  }
  if (session.status === 'complete' && session.payment_status === 'paid') return handleCheckoutCompleted(session);
  return markExpired(booking);
}

// The return page asks the server to check the session with Stripe (webhooks may be slower).
export async function syncSession(booking, sessionId) {
  if (!stripeEnabled() || !sessionId || booking.payment?.stripeSessionId !== sessionId) return booking;
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  if (session.metadata?.bookingId !== String(booking._id)) return booking;
  if (session.status === 'complete') await handleCheckoutCompleted(session);
  return Booking.findById(booking._id);
}
