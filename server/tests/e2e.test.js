// End-to-end workflow tests: subscriptions (Stripe), plan limits, bookings, roles.
// Runs the real Express app against an in-memory MongoDB replica set (transactions enabled)
// and a local Stripe API stand-in. Run with: npm test (from server/).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createFakeStripe } from './helpers/fakeStripe.js';

const WEBHOOK_SECRET = 'whsec_test_secret';
const stripe = createFakeStripe();
let mongo; let server; let base; let mongoose;
let models;
const S = {}; // state shared across the ordered steps

before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  const stripePort = await stripe.listen();
  Object.assign(process.env, {
    NODE_ENV: 'test',
    MONGO_URI: mongo.getUri('domia_test'),
    JWT_ACCESS_SECRET: 'test-access-secret-test-access-secret',
    JWT_REFRESH_SECRET: 'test-refresh-secret-test-refresh-secret',
    CLIENT_URL: 'http://localhost:5173',
    STRIPE_SECRET_KEY: 'sk_test_fake',
    STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
    STRIPE_API_HOST: '127.0.0.1',
    STRIPE_API_PORT: String(stripePort),
    STRIPE_API_PROTOCOL: 'http',
    CLOUDINARY_URL: '',
  });
  ({ default: mongoose } = await import('mongoose'));
  const { connectDB } = await import('../src/config/db.js');
  const { runMigrations } = await import('../src/config/migrations.js');
  const { ensureDefaultCategories } = await import('../src/config/seedCategories.js');
  const { default: app } = await import('../src/app.js');
  await connectDB();
  await runMigrations();
  await ensureDefaultCategories();
  models = {
    User: (await import('../src/models/User.js')).default,
    Tenant: (await import('../src/models/Tenant.js')).default,
    Property: (await import('../src/models/Property.js')).default,
    Category: (await import('../src/models/Category.js')).default,
    Booking: (await import('../src/models/Booking.js')).default,
    RoomNight: (await import('../src/models/RoomNight.js')).default,
    AuditLog: (await import('../src/models/AuditLog.js')).default,
  };
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}/api`;

  const admin = new models.User({ role: 'superadmin', email: 'admin@test.dev', firstName: 'Super', lastName: 'Admin' });
  await admin.setPassword('Admin1234');
  await admin.save();
});

after(async () => {
  await new Promise((r) => server?.close(r));
  await mongoose?.disconnect();
  await stripe.close();
  await mongo?.stop();
});

// ——— helpers ———
async function api(method, path, { token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
const ok = (r, status = 200) => {
  assert.equal(r.status, status, `expected ${status}, got ${r.status}: ${JSON.stringify(r.body)}`);
  return r.body;
};
async function login(email, password) {
  return ok(await api('POST', '/auth/login', { body: { email, password } })).accessToken;
}
async function webhook(type, object) {
  const { payload, signature } = stripe.signedEvent(type, object, WEBHOOK_SECRET);
  const res = await fetch(`${base}/billing/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': signature }, body: payload });
  return { status: res.status, body: await res.json(), payload, signature };
}
const day = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const registerGuest = async (email) => ok(await api('POST', '/auth/register/guest', {
  body: { firstName: 'Gina', lastName: 'Guest', email, password: 'Guest1234', acceptTerms: true },
}), 201).accessToken;

// ——— 1. Subscription plans ———
test('Super Admin manages DB-driven plans', async () => {
  S.admin = await login('admin@test.dev', 'Admin1234');
  const seeded = ok(await api('GET', '/admin/plans', { token: S.admin })).items;
  assert.deepEqual(seeded.map((p) => p.code), ['starter', 'professional', 'premium'], 'legacy plans are seeded with their codes');

  const created = ok(await api('POST', '/admin/plans', { token: S.admin, body: {
    code: 'test-basic', name: 'Test Basic', description: 'For tests', prices: { monthly: 1000, yearly: null },
    limits: { storefronts: 1, properties: 1, rooms: 2 }, features: ['Booking page'], sortOrder: 0,
  } }), 201).plan;
  assert.equal(created.limits.properties, 1);
  S.planId = created.id;

  const dup = await api('POST', '/admin/plans', { token: S.admin, body: { code: 'test-basic', name: 'Dup', prices: { monthly: 1, yearly: null }, limits: { storefronts: 1, properties: 1, rooms: 1 } } });
  assert.equal(dup.status, 409);
  const noPrice = await api('POST', '/admin/plans', { token: S.admin, body: { code: 'free', name: 'Free', prices: { monthly: null, yearly: null }, limits: { storefronts: 1, properties: 1, rooms: 1 } } });
  assert.equal(noPrice.status, 400);

  const pub = ok(await api('GET', '/billing/plans'));
  assert.ok(pub.plans.find((p) => p.code === 'test-basic'), 'active plan is in the public catalogue');
  ok(await api('PATCH', `/admin/plans/${S.planId}`, { token: S.admin, body: { active: false } }));
  assert.ok(!ok(await api('GET', '/billing/plans')).plans.find((p) => p.code === 'test-basic'), 'inactive plan is hidden');
  ok(await api('PATCH', `/admin/plans/${S.planId}`, { token: S.admin, body: { active: true } }));
});

// ——— 2. Owner buys a plan through Stripe Checkout ———
test('Owner subscribes via Stripe Checkout; webhooks sync state idempotently', async () => {
  const reg = ok(await api('POST', '/auth/register/owner', { body: {
    firstName: 'Olga', lastName: 'Owner', email: 'owner@test.dev', password: 'Owner1234', phone: '3331234567', phoneCountry: 'IT', propertyName: 'Casa Test', acceptTerms: true,
  } }), 201);
  S.owner = reg.accessToken;
  S.tenantId = reg.tenant.id;
  assert.equal(reg.tenant.status, 'pending_payment');

  const first = ok(await api('POST', '/billing/checkout', { token: S.owner, body: { plan: 'test-basic', billingCycle: 'monthly' } }), 201);
  assert.match(first.url, /^https:\/\/checkout\.stripe\.test/);
  const again = ok(await api('POST', '/billing/checkout', { token: S.owner, body: { plan: 'test-basic', billingCycle: 'monthly' } }), 201);
  assert.equal(again.sessionId, first.sessionId, 'an open session is reused, never duplicated');
  const yearly = await api('POST', '/billing/checkout', { token: S.owner, body: { plan: 'test-basic', billingCycle: 'yearly' } });
  assert.equal(yearly.status, 400, 'cycle not offered by the plan');

  // Returning from Stripe without paying changes nothing (the browser is not trusted)
  const notPaid = ok(await api('POST', '/billing/checkout/sync', { token: S.owner, body: { sessionId: first.sessionId } }));
  assert.equal(notPaid.tenant.subscription.status, 'none');

  const { session, sub, invoice } = stripe.completeSession(first.sessionId);
  const bad = await fetch(`${base}/billing/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': 't=1,v1=forged' }, body: JSON.stringify({ id: 'evt_x', type: 'checkout.session.completed', data: { object: session } }) });
  assert.equal(bad.status, 400, 'forged webhook rejected');

  const delivered = await webhook('checkout.session.completed', session);
  assert.equal(delivered.status, 200);
  const replay = await fetch(`${base}/billing/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': delivered.signature }, body: delivered.payload });
  assert.equal((await replay.json()).duplicate, true, 'redelivered event is skipped');
  ok(await webhook('invoice.paid', invoice));
  ok(await webhook('invoice.paid', invoice)); // a second distinct delivery of the same invoice

  const tenant = await models.Tenant.findById(S.tenantId).lean();
  assert.equal(tenant.status, 'pending_review', 'first payment submits the application');
  assert.equal(tenant.subscription.status, 'active');
  assert.equal(tenant.subscription.plan, 'test-basic');
  assert.equal(tenant.subscription.stripeSubscriptionId, sub.id);
  const subInfo = ok(await api('GET', '/billing/subscription', { token: S.owner }));
  assert.equal(subInfo.payments.length, 1, 'one payment row per invoice');
  assert.equal(subInfo.payments[0].amount, 1000);
  assert.equal(subInfo.payments[0].card.last4, '4242');

  const second = await api('POST', '/billing/checkout', { token: S.owner, body: { plan: 'test-basic', billingCycle: 'monthly' } });
  assert.equal(second.status, 409, 'no second subscription');
  assert.equal(second.body.error.details.code, 'ALREADY_SUBSCRIBED');

  ok(await api('POST', `/admin/owners/${S.tenantId}/approve`, { token: S.admin }));
  ok(await api('POST', '/owner/acknowledge-approval', { token: S.owner }));
});

// ——— 3. Plan limits are enforced ———
test('Storefront, property and room limits follow the plan', async () => {
  S.sf = ok(await api('POST', '/owner/storefronts', { token: S.owner, body: { name: 'Casa Test Stays' } }), 201).storefront;
  const sf2 = await api('POST', '/owner/storefronts', { token: S.owner, body: { name: 'Second Shop' } });
  assert.equal(sf2.status, 403);
  assert.equal(sf2.body.error.details.code, 'STOREFRONT_LIMIT');

  const cat = await models.Category.findOne({ group: 'type', parentId: null }).lean();
  S.property = ok(await api('POST', '/owner/properties', { token: S.owner, body: { name: 'Villa Uno', categoryId: String(cat._id) } }), 201).property;
  const p2 = await api('POST', '/owner/properties', { token: S.owner, body: { name: 'Villa Due', categoryId: String(cat._id) } });
  assert.equal(p2.status, 403);
  assert.equal(p2.body.error.details.code, 'PROPERTY_LIMIT');

  const room = ok(await api('POST', `/owner/properties/${S.property._id}/rooms`, { token: S.owner, body: { name: 'Sea room', type: 'double', maxGuests: 2, quantity: 1, basePrice: 10000 } }), 201).room;
  S.roomId = room._id;
  const tooMany = await api('PATCH', `/owner/properties/${S.property._id}/rooms/${S.roomId}`, { token: S.owner, body: { quantity: 3 } });
  assert.equal(tooMany.body.error.details.code, 'ROOM_LIMIT');

  // Admin raises the plan's limit → enforced dynamically, no deploy
  ok(await api('PATCH', `/admin/plans/${S.planId}`, { token: S.admin, body: { limits: { properties: 2 } } }));
  ok(await api('POST', '/owner/properties', { token: S.owner, body: { name: 'Villa Due', categoryId: String(cat._id) } }), 201);
  const p3 = await api('POST', '/owner/properties', { token: S.owner, body: { name: 'Villa Tre', categoryId: String(cat._id) } });
  assert.equal(p3.status, 403);

  // Publish Villa Uno (photo upload is outside this test's scope: fixture photos)
  await models.Property.updateOne({ _id: S.property._id }, {
    description: 'A'.repeat(100), 'address.line1': 'Via Roma 1', 'address.city': 'Lecce',
    photos: [{ url: '/u/1.jpg' }, { url: '/u/2.jpg' }, { url: '/u/3.jpg' }],
  });
  ok(await api('POST', `/owner/properties/${S.property._id}/publish`, { token: S.owner }));
  S.slug = S.property.slug;
});

// ——— 4. Visitor books ———
test('Visitor books (pay at property): availability, double-booking prevention, ownership', async () => {
  const anon = await api('POST', '/account/bookings', { body: {} });
  assert.equal(anon.status, 401, 'only signed-in visitors can book');
  const ownerTry = await api('POST', '/account/bookings', { token: S.owner, body: {} });
  assert.equal(ownerTry.status, 403);

  S.guest = await registerGuest('gina@test.dev');
  S.guest2 = await registerGuest('gino@test.dev');
  S.dates = { checkIn: day(20), checkOut: day(23) };

  const quote = ok(await api('GET', `/public/properties/${S.slug}/availability?checkIn=${S.dates.checkIn}&checkOut=${S.dates.checkOut}&adults=2`));
  assert.equal(quote.nights, 3);
  assert.equal(quote.rooms[0].available, 1);
  assert.equal(quote.rooms[0].total, 30000);
  assert.equal(quote.booking.paymentMode, 'property');

  const pastDates = await api('POST', '/account/bookings', { token: S.guest, body: { propertySlug: S.slug, roomId: S.roomId, checkIn: day(-2), checkOut: day(1), adults: 1, guest: { firstName: 'Gina', lastName: 'Guest' }, acceptPolicy: true } });
  assert.equal(pastDates.status, 400, 'past check-in rejected');
  const tooManyGuests = await api('POST', '/account/bookings', { token: S.guest, body: { propertySlug: S.slug, roomId: S.roomId, ...S.dates, adults: 3, guest: { firstName: 'Gina', lastName: 'Guest' }, acceptPolicy: true } });
  assert.equal(tooManyGuests.status, 400, 'over room capacity rejected');

  const body = { propertySlug: S.slug, roomId: S.roomId, ...S.dates, adults: 2, children: 0, guest: { firstName: 'Gina', lastName: 'Guest', phone: '+393330000000', specialRequests: 'Late arrival' }, acceptPolicy: true };
  // Two visitors confirm the last unit at the same moment: exactly one wins
  const [a, b] = await Promise.all([
    api('POST', '/account/bookings', { token: S.guest, body }),
    api('POST', '/account/bookings', { token: S.guest2, body: { ...body, guest: { firstName: 'Gino', lastName: 'Rival' } } }),
  ]);
  const statuses = [a.status, b.status].sort();
  assert.deepEqual(statuses, [201, 409], `one booking wins, one is refused (got ${statuses})`);
  const winner = a.status === 201 ? { res: a, token: S.guest, loser: S.guest2 } : { res: b, token: S.guest2, loser: S.guest };
  S.booking = winner.res.body.booking;
  S.bookerToken = winner.token;
  S.otherGuest = winner.loser;
  assert.equal(S.booking.status, 'confirmed', 'instant booking');
  assert.equal(S.booking.paymentStatus, 'unpaid', 'payment status tracked separately');
  assert.match(S.booking.reference, /^DM-[A-Z0-9]{8}$/);

  const nights = await models.RoomNight.find({ roomId: S.roomId }).lean();
  assert.equal(nights.length, 3);
  assert.ok(nights.every((n) => n.booked === 1), 'inventory never overbooked');

  const after = ok(await api('GET', `/public/properties/${S.slug}/availability?checkIn=${day(21)}&checkOut=${day(22)}`));
  assert.equal(after.rooms[0].available, 0);

  const mine = ok(await api('GET', '/account/bookings?scope=upcoming', { token: S.bookerToken }));
  assert.equal(mine.items.length, 1, 'booking appears in the visitor profile');
  const peek = await api('GET', `/account/bookings/${S.booking.reference}`, { token: S.otherGuest });
  assert.equal(peek.status, 404, 'another visitor cannot read it');
});

// ——— 5. Owner manages, other owners can't ———
test('Owner sees and manages the booking; other owners are isolated', async () => {
  const list = ok(await api('GET', '/owner/bookings?scope=upcoming', { token: S.owner }));
  assert.equal(list.items.length, 1);
  assert.equal(list.items[0].guest.specialRequests, 'Late arrival');
  assert.ok(list.items[0].guestAccount.email, 'owner sees guest contact');

  ok(await api('POST', '/admin/owners', { token: S.admin, body: { firstName: 'Bob', lastName: 'Rival', email: 'rival@test.dev', password: 'Rival1234', propertyName: 'Rival Inn', plan: 'premium', status: 'active' } }), 201);
  const rival = await login('rival@test.dev', 'Rival1234');
  assert.equal(ok(await api('GET', '/owner/bookings', { token: rival })).items.length, 0);
  assert.equal((await api('GET', `/owner/bookings/${S.booking.id}`, { token: rival })).status, 404, 'ID manipulation → not found');
  assert.equal((await api('POST', `/owner/bookings/${S.booking.id}/cancel`, { token: rival, body: {} })).status, 404);
  assert.equal((await api('GET', '/admin/bookings', { token: S.owner })).status, 403, 'owners cannot use admin API');
  assert.equal((await api('GET', '/owner/bookings', { token: S.guest })).status, 403, 'visitors cannot use owner API');

  const edited = ok(await api('PATCH', `/owner/bookings/${S.booking.id}`, { token: S.owner, body: { ownerNote: 'VIP', guest: { arrivalTime: '18:30' } } })).booking;
  assert.equal(edited.ownerNote, 'VIP');
  const guestView = ok(await api('GET', `/account/bookings/${S.booking.reference}`, { token: S.bookerToken })).booking;
  assert.equal(guestView.ownerNote, undefined, 'internal note hidden from the guest');
  assert.equal(guestView.guest.arrivalTime, '18:30');

  const paid = ok(await api('POST', `/owner/bookings/${S.booking.id}/mark-paid`, { token: S.owner, body: {} })).booking;
  assert.equal(paid.paymentStatus, 'paid');
  assert.equal(paid.status, 'confirmed');
});

// ——— 6. Online payment + approval + cancellation refund ———
test('Online payment with owner approval, guest cancellation refunds via Stripe', async () => {
  await models.Property.updateOne({ _id: S.property._id }, { 'booking.paymentMode': 'online', 'booking.instantBook': false });
  const dates = { checkIn: day(40), checkOut: day(42) };
  const created = ok(await api('POST', '/account/bookings', { token: S.guest, body: { propertySlug: S.slug, roomId: S.roomId, ...dates, adults: 1, guest: { firstName: 'Gina', lastName: 'Guest' }, acceptPolicy: true } }), 201);
  assert.ok(created.checkoutUrl, 'redirect to Stripe Checkout');
  assert.equal(created.booking.status, 'pending');
  assert.equal(created.booking.paymentStatus, 'pending');
  const dbBooking = await models.Booking.findById(created.booking.id).lean();
  const repeat = ok(await api('POST', '/account/bookings', { token: S.guest, body: { propertySlug: S.slug, roomId: S.roomId, ...dates, adults: 1, guest: { firstName: 'Gina', lastName: 'Guest' }, acceptPolicy: true } }), 201);
  assert.equal(repeat.booking.id, created.booking.id, 'double submit reuses the pending booking');

  const premature = await api('POST', `/owner/bookings/${created.booking.id}/confirm`, { token: S.owner, body: {} });
  assert.equal(premature.status, 409, 'cannot accept before payment');

  const { session } = stripe.completeSession(dbBooking.payment.stripeSessionId);
  // Return page sync (server asks Stripe) — then the webhook arrives too: applied once
  const synced = ok(await api('POST', `/account/bookings/${created.booking.reference}/sync`, { token: S.guest, body: { sessionId: session.id } })).booking;
  assert.equal(synced.paymentStatus, 'paid');
  assert.equal(synced.status, 'pending', 'request to book waits for the owner');
  ok(await webhook('checkout.session.completed', session));
  const once = await models.Booking.findById(created.booking.id).lean();
  assert.equal(once.history.filter((h) => h.action === 'paid').length, 1, 'payment applied exactly once');

  const accepted = ok(await api('POST', `/owner/bookings/${created.booking.id}/confirm`, { token: S.owner, body: {} })).booking;
  assert.equal(accepted.status, 'confirmed');

  const cancel = ok(await api('POST', `/account/bookings/${created.booking.reference}/cancel`, { token: S.guest, body: { reason: 'Plans changed' } }));
  assert.equal(cancel.booking.status, 'cancelled');
  assert.equal(cancel.refund, 20000, 'moderate policy, 40 days ahead → full refund');
  assert.equal(cancel.booking.paymentStatus, 'refunded');
  assert.equal(stripe.db.refunds.at(-1).amount, 20000, 'refund issued through Stripe');
  const freed = ok(await api('GET', `/public/properties/${S.slug}/availability?checkIn=${dates.checkIn}&checkOut=${dates.checkOut}`));
  assert.equal(freed.rooms[0].available, 1, 'cancellation released the room');
  const again = await api('POST', `/account/bookings/${created.booking.reference}/cancel`, { token: S.guest, body: {} });
  assert.equal(again.status, 409, 'cannot cancel twice');
});

test('Unpaid online booking expires and frees the room', async () => {
  const dates = { checkIn: day(50), checkOut: day(51) };
  const created = ok(await api('POST', '/account/bookings', { token: S.guest2, body: { propertySlug: S.slug, roomId: S.roomId, ...dates, adults: 1, guest: { firstName: 'Gino', lastName: 'G' }, acceptPolicy: true } }), 201);
  const b = await models.Booking.findById(created.booking.id).lean();
  const session = stripe.db.sessions[b.payment.stripeSessionId];
  session.status = 'expired';
  ok(await webhook('checkout.session.expired', session));
  const expired = ok(await api('GET', `/account/bookings/${created.booking.reference}`, { token: S.guest2 })).booking;
  assert.equal(expired.status, 'expired');
  const free = ok(await api('GET', `/public/properties/${S.slug}/availability?checkIn=${dates.checkIn}&checkOut=${dates.checkOut}`));
  assert.equal(free.rooms[0].available, 1);
});

// ——— 7. Super Admin CRUD on bookings and visitors ———
test('Super Admin: platform-wide booking CRUD', async () => {
  const all = ok(await api('GET', '/admin/bookings', { token: S.admin }));
  assert.ok(all.total >= 3, 'sees bookings of every owner');
  const detail = ok(await api('GET', `/admin/bookings/${S.booking.id}`, { token: S.admin })).booking;
  assert.equal(detail.tenant.name, 'Casa Test');

  const guestUser = await models.User.findOne({ email: 'gino@test.dev' }).lean();
  const manual = ok(await api('POST', '/admin/bookings', { token: S.admin, body: {
    propertyId: S.property._id, roomId: S.roomId, checkIn: day(60), checkOut: day(62), adults: 2, guestUserId: String(guestUser._id), paymentStatus: 'paid', ownerNote: 'Phone booking',
  } }), 201).booking;
  assert.equal(manual.status, 'confirmed');
  assert.equal(manual.source, 'admin');
  assert.equal(manual.payment.amountPaid, 20000);
  const clash = await api('POST', '/admin/bookings', { token: S.admin, body: { propertyId: S.property._id, roomId: S.roomId, checkIn: day(61), checkOut: day(63), adults: 1, guest: { firstName: 'A', lastName: 'B', email: 'a@b.dev' } } });
  assert.equal(clash.status, 409, 'admin bookings respect availability too');

  const moved = ok(await api('PATCH', `/admin/bookings/${manual.id}`, { token: S.admin, body: { checkIn: day(70), checkOut: day(73) } })).booking;
  assert.equal(moved.nights, 3);
  assert.equal(moved.pricing.total, 30000, 're-priced');
  const oldFree = ok(await api('GET', `/public/properties/${S.slug}/availability?checkIn=${day(60)}&checkOut=${day(62)}`));
  assert.equal(oldFree.rooms[0].available, 1, 'old nights released when moving');

  const inProfile = ok(await api('GET', '/account/bookings', { token: S.guest2 })).items.find((x) => x.id === manual.id);
  assert.ok(inProfile, 'manual booking appears in the visitor profile');
  const ownerSees = ok(await api('GET', `/owner/bookings/${manual.id}`, { token: S.owner })).booking;
  assert.equal(ownerSees.reference, manual.reference, 'and to the owner');

  const status = ok(await api('POST', `/admin/bookings/${manual.id}/status`, { token: S.admin, body: { status: 'cancelled', reason: 'Data fix' } })).booking;
  assert.equal(status.status, 'cancelled');
  assert.equal(status.inventoryHeld, false);
  const restored = ok(await api('POST', `/admin/bookings/${manual.id}/status`, { token: S.admin, body: { status: 'confirmed' } })).booking;
  assert.equal(restored.inventoryHeld, true, 're-confirming re-takes the nights');

  assert.equal((await api('DELETE', `/admin/bookings/${manual.id}`, { token: S.admin })).status, 204);
  assert.equal((await api('GET', `/admin/bookings/${manual.id}`, { token: S.admin })).status, 404);
  const nightsLeft = await models.RoomNight.find({ roomId: S.roomId, date: { $gte: day(70), $lt: day(73) } }).lean();
  assert.ok(nightsLeft.every((n) => n.booked === 0), 'delete released inventory');

  const audits = await models.AuditLog.find({ action: /^booking\./ }).lean();
  assert.ok(audits.some((a) => a.action === 'booking.delete') && audits.some((a) => a.action === 'booking.create'), 'admin actions are audited');
});

test('Super Admin: visitor CRUD with integrity checks', async () => {
  const created = ok(await api('POST', '/admin/travellers', { token: S.admin, body: { firstName: 'Vera', lastName: 'Visitor', email: 'vera@test.dev', password: 'Vera12345' } }), 201).traveller;
  const updated = ok(await api('PATCH', `/admin/travellers/${created.id}`, { token: S.admin, body: { lastName: 'Visitante' } })).traveller;
  assert.equal(updated.lastName, 'Visitante');
  const holder = await models.User.findOne({ email: (await models.Booking.findById(S.booking.id)).guest.email === 'gina@test.dev' ? 'gina@test.dev' : 'gino@test.dev' });
  const profile = ok(await api('GET', `/admin/travellers/${holder._id}`, { token: S.admin }));
  assert.ok(profile.bookings.length >= 1);
  const blocked = await api('DELETE', `/admin/travellers/${holder._id}`, { token: S.admin });
  assert.equal(blocked.status, 409, 'cannot delete a visitor with upcoming stays');
  assert.equal((await api('DELETE', `/admin/travellers/${created.id}`, { token: S.admin })).status, 204);
});

// ——— 8. Subscription changes & lifecycle ———
test('Plan change through Stripe, downgrade guard, renewal failure and cancellation', async () => {
  const pro = ok(await api('POST', '/billing/change-plan', { token: S.owner, body: { plan: 'professional', billingCycle: 'monthly' } })).tenant;
  assert.equal(pro.subscription.plan, 'professional');
  assert.equal(pro.subscription.planName, 'Professional');
  // Stripe then delivers the prorated upgrade invoice
  const upgraded = stripe.db.subs[(await models.Tenant.findById(S.tenantId).lean()).subscription.stripeSubscriptionId];
  ok(await webhook('invoice.paid', stripe.db.invoices[upgraded.latest_invoice]));
  ok(await webhook('customer.subscription.updated', upgraded));
  assert.equal((await models.Tenant.findById(S.tenantId).lean()).subscription.plan, 'professional', 'webhook agrees with the change');

  // Downgrade to a plan that can't hold 2 properties
  ok(await api('POST', '/admin/plans', { token: S.admin, body: { code: 'tiny', name: 'Tiny', prices: { monthly: 500, yearly: null }, limits: { storefronts: 1, properties: 1, rooms: 1 } } }), 201);
  const down = await api('POST', '/billing/change-plan', { token: S.owner, body: { plan: 'tiny', billingCycle: 'monthly' } });
  assert.equal(down.status, 409);
  assert.equal(down.body.error.details.code, 'PLAN_LIMIT_EXCEEDED');

  const inUse = await api('DELETE', `/admin/plans/${(ok(await api('GET', '/admin/plans', { token: S.admin })).items.find((p) => p.code === 'professional')).id}`, { token: S.admin });
  assert.equal(inUse.status, 409, 'plans with subscribers cannot be deleted');

  const subs = ok(await api('GET', '/admin/subscriptions', { token: S.admin }));
  const mine = subs.items.find((r) => r.id === S.tenantId);
  assert.equal(mine.subscription.managedByStripe, true);
  assert.ok(mine.payments.count >= 2, 'payment history includes the upgrade invoice');

  const tenant = await models.Tenant.findById(S.tenantId).lean();
  const sub = stripe.db.subs[tenant.subscription.stripeSubscriptionId];
  sub.status = 'past_due';
  ok(await webhook('customer.subscription.updated', sub));
  ok(await webhook('invoice.payment_failed', { ...stripe.db.invoices[sub.latest_invoice], id: 'in_failed_1', number: 'INV-F', amount_paid: 0, amount_due: 3900 }));
  const pastDue = ok(await api('GET', '/billing/subscription', { token: S.owner }));
  assert.equal(pastDue.tenant.subscription.status, 'past_due');
  assert.ok(pastDue.payments.some((p) => p.status === 'failed'), 'failed renewal recorded');
  assert.equal((await api('GET', '/owner/bookings', { token: S.owner })).status, 200, 'past_due keeps access while Stripe retries');

  const canceling = ok(await api('POST', '/billing/cancel', { token: S.owner })).tenant;
  assert.equal(canceling.subscription.cancelAtPeriodEnd, true);

  sub.status = 'canceled';
  ok(await webhook('customer.subscription.deleted', sub));
  const locked = await api('GET', '/owner/bookings', { token: S.owner });
  assert.equal(locked.status, 402, 'expired subscription locks the owner panel');
  assert.equal((await api('GET', `/public/properties/${S.slug}`)).status, 404, 'and hides the listing');
  const bookAttempt = await api('GET', `/public/properties/${S.slug}/availability?checkIn=${day(80)}&checkOut=${day(81)}`);
  assert.equal(bookAttempt.status, 404, 'no bookings on a lapsed account');

  // Admin grants a complimentary plan → back online
  const comp = ok(await api('POST', `/admin/subscriptions/${S.tenantId}/change-plan`, { token: S.admin, body: { plan: 'premium', billingCycle: 'monthly' } }));
  assert.equal(comp.subscription.complimentary, true);
  assert.equal((await api('GET', '/owner/bookings', { token: S.owner })).status, 200);
  // A late event about the old Stripe subscription must not override it
  ok(await webhook('customer.subscription.updated', sub));
  assert.equal((await models.Tenant.findById(S.tenantId).lean()).subscription.plan, 'premium');
});
