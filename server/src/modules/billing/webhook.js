import StripeEvent from '../../models/StripeEvent.js';
import logger from '../../utils/logger.js';
import { constructWebhookEvent, webhookEnabled, getStripe, idOf } from '../../config/stripe.js';
import * as billing from './billing.service.js';
import * as bookingPayments from '../booking/booking.payments.js';

// POST /api/billing/webhook — mounted with express.raw() BEFORE express.json() (signature needs the raw body).
export async function stripeWebhook(req, res) {
  if (!webhookEnabled()) return res.status(503).json({ error: { message: 'Stripe webhooks are not configured' } });

  let event;
  try {
    event = constructWebhookEvent(req.body, req.headers['stripe-signature']);
  } catch (err) {
    logger.warn('Stripe webhook signature check failed:', err.message);
    return res.status(400).json({ error: { message: 'Invalid signature' } });
  }

  // Idempotency: claim the event id; a redelivery of a processed event is acknowledged and skipped.
  try {
    await StripeEvent.create({ _id: event.id, type: event.type });
  } catch (err) {
    if (err.code === 11000) {
      const seen = await StripeEvent.findById(event.id).lean();
      if (seen?.status === 'processed') return res.json({ received: true, duplicate: true });
      // Still "processing" (crashed earlier or concurrent delivery) → let this delivery retry it
    } else throw err;
  }

  try {
    await dispatch(event);
    await StripeEvent.updateOne({ _id: event.id }, { status: 'processed', $unset: { error: 1 } });
    return res.json({ received: true });
  } catch (err) {
    logger.error(`Stripe webhook ${event.type} (${event.id}) failed:`, err);
    // Forget the claim so Stripe's retry processes it again
    await StripeEvent.deleteOne({ _id: event.id }).catch(() => {});
    return res.status(500).json({ error: { message: 'Webhook processing failed' } });
  }
}

const isBooking = (obj) => obj?.metadata?.kind === 'booking';

async function dispatch(event) {
  const obj = event.data.object;
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      if (isBooking(obj)) return bookingPayments.handleCheckoutCompleted(obj);
      if (obj.mode === 'subscription' && obj.subscription) {
        const sub = await getStripe().subscriptions.retrieve(idOf(obj.subscription));
        return billing.applySubscription(sub);
      }
      return null;

    case 'checkout.session.async_payment_failed':
      if (isBooking(obj)) return bookingPayments.handleCheckoutFailed(obj);
      return null;

    case 'checkout.session.expired':
      if (isBooking(obj)) return bookingPayments.handleCheckoutExpired(obj);
      return billing.handleCheckoutExpired(obj);

    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
    case 'customer.subscription.paused':
    case 'customer.subscription.resumed':
      return billing.applySubscription(obj);

    case 'invoice.paid':
    case 'invoice.payment_succeeded':
      return billing.recordInvoice(obj, 'succeeded');

    case 'invoice.payment_failed':
      return billing.recordInvoice(obj, 'failed');

    case 'charge.refunded':
      await bookingPayments.handleChargeRefunded(obj);
      return billing.recordSubscriptionRefund(obj);

    default:
      return null; // not used
  }
}
