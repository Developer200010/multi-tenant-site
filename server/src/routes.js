import { Router } from 'express';
import healthRoutes from './modules/health/health.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import billingRoutes from './modules/billing/billing.routes.js';
import ownerRoutes from './modules/owner/owner.routes.js';
import publicRoutes from './modules/public/public.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';
import accountRoutes from './modules/booking/account.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/public', publicRoutes); // guest site (no auth)
router.use('/billing', billingRoutes); // owner plans & checkout
router.use('/owner', ownerRoutes); // owner panel (approved + active plan)
router.use('/account', accountRoutes); // visitor's own bookings
router.use('/admin', adminRoutes); // super admin

export default router;
