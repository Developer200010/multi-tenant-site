import { Router } from 'express';
import * as ctrl from './auth.controller.js';
import * as schemas from './auth.schemas.js';
import validate from '../../middleware/validate.js';
import { authenticate } from '../../middleware/auth.js';
import { authLimiter } from '../../middleware/rateLimit.js';

const router = Router();

router.post('/register/guest', authLimiter, validate(schemas.registerGuestSchema), ctrl.registerGuest);
router.post('/register/owner', authLimiter, validate(schemas.registerOwnerSchema), ctrl.registerOwner);
router.post('/check-availability', authLimiter, validate(schemas.availabilitySchema), ctrl.checkAvailability);
router.post('/login', authLimiter, validate(schemas.loginSchema), ctrl.login);
router.post('/refresh', ctrl.refresh);
router.post('/logout', ctrl.logout);
router.get('/me', authenticate, ctrl.me);
router.patch('/me', authenticate, validate(schemas.updateMeSchema), ctrl.updateMe);
router.post('/change-password', authenticate, authLimiter, validate(schemas.changePasswordSchema), ctrl.changePassword);
router.post('/forgot-password', authLimiter, validate(schemas.forgotPasswordSchema), ctrl.forgotPassword);
router.post('/reset-password', authLimiter, validate(schemas.resetPasswordSchema), ctrl.resetPassword);

export default router;
