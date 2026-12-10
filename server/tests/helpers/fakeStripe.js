// Minimal local stand-in for the Stripe REST API, used only by the automated tests.
// The real Stripe SDK talks to it over HTTP (STRIPE_API_HOST/PORT/PROTOCOL), so the app code under test
// is exactly the production code path. Webhooks are signed with Stripe's own test-header helper.
import http from 'node:http';
import Stripe from 'stripe';

// Parses Stripe's form encoding: a[b][0][c]=v → { a: { b: [{ c: 'v' }] } }
function parseForm(body) {
  const out = {};
  for (const [rawKey, value] of new URLSearchParams(body)) {
    const keys = rawKey.replace(/\]/g, '').split('[');
    let node = out;
    keys.forEach((k, i) => {
      const last = i === keys.length - 1;
      const nextIsIndex = !last && /^\d+$/.test(keys[i + 1]);
      if (last) node[k] = value;
      else node = node[k] ??= nextIsIndex ? [] : {};
    });
  }
  return out;
}

const now = () => Math.floor(Date.now() / 1000);

export function createFakeStripe() {
  const db = { customers: {}, products: {}, prices: {}, sessions: {}, subs: {}, invoices: {}, pis: {}, refunds: [], calls: [] };
  let n = 0;
  const id = (p) => `${p}_test${(n += 1)}${Math.random().toString(36).slice(2, 7)}`;

  function makePI(amount) {
    const pi = { id: id('pi'), object: 'payment_intent', amount, latest_charge: id('ch'), payment_method: { id: id('pm'), card: { brand: 'visa', last4: '4242', exp_month: 12, exp_year: 2030 } } };
    db.pis[pi.id] = pi;
    return pi;
  }

  function makeInvoice(sub, amount, reason = 'subscription_create') {
    const pi = makePI(amount);
    const item = sub.items.data[0];
    const inv = {
      id: id('in'), object: 'invoice', number: `INV-${n}`, customer: sub.customer, currency: 'eur',
      amount_paid: amount, amount_due: amount, billing_reason: reason, hosted_invoice_url: 'https://invoice.test',
      parent: { subscription_details: { subscription: sub.id, metadata: sub.metadata } },
      lines: { data: [{ pricing: { price_details: { price: item.price.id } }, period: { start: item.current_period_start, end: item.current_period_end } }] },
      payments: { data: [{ payment: { payment_intent: pi.id } }] },
    };
    db.invoices[inv.id] = inv;
    sub.latest_invoice = inv.id;
    return inv;
  }

  // Test helper: the customer pays the Checkout Session.
  function completeSession(sessionId) {
    const s = db.sessions[sessionId];
    s.status = 'complete';
    s.payment_status = 'paid';
    if (s.mode === 'subscription') {
      const price = db.prices[s.line_items[0].price];
      const sub = {
        id: id('sub'), object: 'subscription', status: 'active', customer: s.customer, metadata: s.subscription_data?.metadata || {},
        cancel_at_period_end: false, cancel_at: null, canceled_at: null,
        items: { data: [{ id: id('si'), price, current_period_start: now(), current_period_end: now() + 30 * 86400 }] },
      };
      db.subs[sub.id] = sub;
      s.subscription = sub.id;
      const invoice = makeInvoice(sub, price.unit_amount);
      return { session: s, sub, invoice };
    }
    const pi = makePI(s.amount_total);
    s.payment_intent = pi.id;
    return { session: s, pi };
  }

  const routes = [
    ['POST', /^\/v1\/customers$/, (b) => { const c = { id: id('cus'), object: 'customer', ...b }; db.customers[c.id] = c; return c; }],
    ['POST', /^\/v1\/products$/, (b) => { const p = { id: id('prod'), object: 'product', active: true, ...b }; db.products[p.id] = p; return p; }],
    ['POST', /^\/v1\/products\/([^/]+)$/, (b, [pid]) => Object.assign(db.products[pid], b)],
    ['POST', /^\/v1\/prices$/, (b) => {
      const p = { id: id('price'), object: 'price', product: b.product, currency: b.currency, unit_amount: Number(b.unit_amount), recurring: { interval: b.recurring.interval }, active: true };
      db.prices[p.id] = p;
      return p;
    }],
    ['POST', /^\/v1\/prices\/([^/]+)$/, (b, [pid]) => Object.assign(db.prices[pid], { active: b.active !== 'false' })],
    ['POST', /^\/v1\/checkout\/sessions$/, (b) => {
      const lineItems = b.line_items;
      const amount = b.mode === 'subscription'
        ? db.prices[lineItems[0].price].unit_amount
        : Number(lineItems[0].price_data.unit_amount) * Number(lineItems[0].quantity || 1);
      const s = {
        id: id('cs'), object: 'checkout.session', mode: b.mode, status: 'open', payment_status: 'unpaid',
        url: `https://checkout.stripe.test/${n}`, metadata: b.metadata || {}, client_reference_id: b.client_reference_id,
        customer: b.customer || null, customer_email: b.customer_email, expires_at: Number(b.expires_at), amount_total: amount,
        currency: 'eur', subscription: null, payment_intent: null, line_items: lineItems, subscription_data: b.subscription_data,
      };
      db.sessions[s.id] = s;
      return s;
    }],
    ['GET', /^\/v1\/checkout\/sessions\/([^/]+)$/, (b, [sid], q) => {
      const s = db.sessions[sid];
      if (!s) return [404, { error: { type: 'invalid_request_error', code: 'resource_missing', message: 'No such session' } }];
      const expand = Object.values(parseForm(q).expand || {});
      return expand.includes('subscription') && s.subscription ? { ...s, subscription: db.subs[s.subscription] } : s;
    }],
    ['POST', /^\/v1\/checkout\/sessions\/([^/]+)\/expire$/, (b, [sid]) => {
      const s = db.sessions[sid];
      if (s.status !== 'open') return [400, { error: { type: 'invalid_request_error', message: `Session is ${s.status}` } }];
      s.status = 'expired';
      return s;
    }],
    ['GET', /^\/v1\/subscriptions\/([^/]+)$/, (b, [sid]) => db.subs[sid]],
    ['POST', /^\/v1\/subscriptions\/([^/]+)$/, (b, [sid]) => {
      const sub = db.subs[sid];
      if (b.items) {
        const item = sub.items.data[0];
        item.price = db.prices[b.items[0].price];
        makeInvoice(sub, item.price.unit_amount, 'subscription_update');
      }
      if (b.metadata) sub.metadata = { ...sub.metadata, ...b.metadata };
      if (b.cancel_at_period_end !== undefined) sub.cancel_at_period_end = b.cancel_at_period_end === 'true';
      return { ...sub, pending_update: null };
    }],
    ['DELETE', /^\/v1\/subscriptions\/([^/]+)$/, (b, [sid]) => {
      const sub = db.subs[sid];
      Object.assign(sub, { status: 'canceled', canceled_at: now() });
      return sub;
    }],
    ['GET', /^\/v1\/invoices\/([^/]+)$/, (b, [iid]) => db.invoices[iid]],
    ['GET', /^\/v1\/payment_intents\/([^/]+)$/, (b, [pid]) => db.pis[pid]],
    ['POST', /^\/v1\/refunds$/, (b) => {
      const r = { id: id('re'), object: 'refund', payment_intent: b.payment_intent, amount: b.amount ? Number(b.amount) : db.pis[b.payment_intent]?.amount };
      db.refunds.push(r);
      return r;
    }],
    ['POST', /^\/v1\/billing_portal\/sessions$/, () => ({ id: id('bps'), url: 'https://billing.stripe.test/portal' })],
  ];

  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const [path, query = ''] = req.url.split('?');
      const form = parseForm(body);
      db.calls.push({ method: req.method, path, body: form, idempotencyKey: req.headers['idempotency-key'] });
      const route = routes.find(([m, rx]) => m === req.method && rx.test(path));
      let status = 200;
      let out = route ? route[2](form, path.match(route[1]).slice(1), query) : [404, { error: { message: `fake: no route ${req.method} ${path}` } }];
      if (Array.isArray(out)) [status, out] = out;
      res.writeHead(status, { 'Content-Type': 'application/json', 'Request-Id': 'req_test' });
      res.end(JSON.stringify(out ?? {}));
    });
  });

  return {
    db,
    completeSession,
    listen: () => new Promise((resolve) => { server.listen(0, '127.0.0.1', () => resolve(server.address().port)); }),
    close: () => new Promise((resolve) => { server.close(resolve); }),
    // A signed webhook delivery, exactly as Stripe sends it
    signedEvent(type, object, secret) {
      const event = { id: `evt_${(n += 1)}${Math.random().toString(36).slice(2, 8)}`, object: 'event', type, created: now(), data: { object } };
      const payload = JSON.stringify(event);
      return { event, payload, signature: Stripe.webhooks.generateTestHeaderString({ payload, secret }) };
    },
  };
}
