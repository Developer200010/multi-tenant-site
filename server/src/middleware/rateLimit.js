import rateLimit from 'express-rate-limit';
import env from '../config/env.js';

// General API limiter
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isProd ? 500 : 5000,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

// Stricter limiter for login/register/password reset (relaxed in development for testing)
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isProd ? 20 : 500,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'Too many attempts, please try again later' } },
});
