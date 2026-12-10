import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';

const ACCESS_TTL = '15m';
const REFRESH_TTL_DAYS = 7;
const REFRESH_TTL_DAYS_REMEMBER = 30;

export const REFRESH_COOKIE = 'domia_rt';

export function signAccessToken(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role, tenantId: user.tenantId ? String(user.tenantId) : null, email: user.email },
    env.jwtAccessSecret,
    { expiresIn: ACCESS_TTL },
  );
}

export function signRefreshToken(user, remember = false) {
  const days = remember ? REFRESH_TTL_DAYS_REMEMBER : REFRESH_TTL_DAYS;
  const token = jwt.sign(
    { sub: String(user._id), tv: user.tokenVersion, rm: remember ? 1 : 0 },
    env.jwtRefreshSecret,
    { expiresIn: `${days}d` },
  );
  return { token, maxAge: days * 24 * 60 * 60 * 1000 };
}

export const verifyAccessToken = (token) => jwt.verify(token, env.jwtAccessSecret);
export const verifyRefreshToken = (token) => jwt.verify(token, env.jwtRefreshSecret);

export function refreshCookieOptions(maxAge) {
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    path: '/api/auth',
    ...(maxAge !== undefined && { maxAge }),
  };
}

// Random token for password reset links; only its hash is stored.
export function createResetToken() {
  const token = crypto.randomBytes(32).toString('hex');
  return { token, hash: hashToken(token) };
}

export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
