import { Router } from 'express';
import { authenticate, requireRole, tenantScope, requireOwnerAccess } from '../../middleware/auth.js';
import User from '../../models/User.js';
import Tenant from '../../models/Tenant.js';
import ApiError from '../../utils/ApiError.js';
import propertyRoutes from '../property/property.routes.js';
import * as propertySvc from '../property/property.service.js';
import storefrontRoutes from '../storefront/storefront.routes.js';
import * as storefrontSvc from '../storefront/storefront.service.js';
import bookingRoutes from '../booking/owner.routes.js';
import * as bookingSvc from '../booking/booking.service.js';

const router = Router();

router.use(authenticate, requireRole('owner'), tenantScope);

// Owner has seen the "approved" screen — don't show it again.
// Allowed before full access checks, since it's part of reaching the dashboard.
router.post('/acknowledge-approval', async (req, res) => {
  const tenant = await Tenant.findById(req.tenantId);
  if (!tenant || tenant.status !== 'active') throw ApiError.badRequest('Account is not approved');
  tenant.review.acknowledgedAt ??= new Date();
  await tenant.save();
  res.json({ tenant: tenant.toSummary() });
});

router.use(requireOwnerAccess);

router.use('/properties', propertyRoutes);
router.use('/storefronts', storefrontRoutes);
router.use('/bookings', bookingRoutes);

// Dashboard summary with live booking numbers.
router.get('/dashboard', async (req, res) => {
  const tenant = req.tenant;
  const [owner, { items, limits }, storefronts, bookings] = await Promise.all([
    User.findById(req.auth.userId), propertySvc.listForTenant(tenant), storefrontSvc.listForTenant(tenant._id), bookingSvc.ownerStats(tenant._id),
  ]);
  const sfItems = storefronts.items;
  const sfFocus = sfItems.find((s) => s.status !== 'published') || sfItems[0];
  // Onboarding steps refer to the first property still being worked on (or the first one)
  const focus = items.find((p) => p.status !== 'published') || items[0];
  const base = focus ? `/owner/properties/${focus.id}` : '/owner/properties/new';
  const target = (tab) => (focus && !focus.setupComplete ? `${base}/setup` : focus ? `${base}?tab=${tab}` : base);
  const anyRooms = items.some((p) => p.rooms.types > 0);

  res.json({
    tenant: tenant.toSummary(),
    owner: { firstName: owner.firstName },
    properties: {
      total: items.length,
      published: items.filter((p) => p.status === 'published').length,
      drafts: items.filter((p) => p.status !== 'published').length,
      items: items.slice(0, 5),
      limits,
    },
    storefronts: {
      total: sfItems.length,
      published: sfItems.filter((s) => s.status === 'published').length,
      unreadInquiries: sfItems.reduce((n, s) => n + s.unreadInquiries, 0),
      items: sfItems.slice(0, 6),
    },
    stats: bookings.stats,
    revenueByMonth: bookings.revenueByMonth,
    upcomingArrivals: bookings.upcomingArrivals,
    upcomingDepartures: bookings.upcomingDepartures,
    onboarding: [
      { key: 'account', done: true },
      { key: 'plan', done: true },
      { key: 'approved', done: true },
      { key: 'storefront', done: sfItems.length > 0, to: sfFocus ? `/owner/storefronts/${sfFocus.id}` : '/owner/storefronts/new' },
      { key: 'storefrontLive', done: sfItems.some((s) => s.status === 'published'), to: sfFocus ? `/owner/storefronts/${sfFocus.id}` : '/owner/storefronts/new' },
      { key: 'property', done: items.length > 0, to: focus ? target('basics') : '/owner/properties/new' },
      { key: 'photos', done: items.some((p) => p.photos >= propertySvc.MIN_PHOTOS_TO_PUBLISH), to: target('photos') },
      { key: 'rooms', done: anyRooms, to: target('rooms') },
      { key: 'publish', done: items.some((p) => p.status === 'published'), to: focus ? base : '/owner/properties/new' },
    ],
  });
});

export default router;
