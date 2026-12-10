import ApiError from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/tokens.js';
import Tenant, { ACCESS_STATUSES } from '../models/Tenant.js';
import { expireLapsedSubscriptions } from '../modules/billing/billing.service.js';

function readToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

function toAuth(payload) {
  return { userId: payload.sub, role: payload.role, tenantId: payload.tenantId, email: payload.email };
}

// Requires a valid Bearer access token. Sets req.auth = { userId, role, tenantId, email }.
export function authenticate(req, res, next) {
  const token = readToken(req);
  if (!token) return next(ApiError.unauthorized('Authentication required'));
  try {
    req.auth = toAuth(verifyAccessToken(token));
    next();
  } catch {
    next(ApiError.unauthorized('Invalid or expired token'));
  }
}

// Like authenticate, but anonymous requests pass through (req.auth stays undefined).
export function optionalAuth(req, res, next) {
  const token = readToken(req);
  if (token) {
    try { req.auth = toAuth(verifyAccessToken(token)); } catch { /* treat as anonymous */ }
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      return next(ApiError.forbidden('You do not have access to this resource'));
    }
    next();
  };
}

// For tenant-owned data: exposes req.tenantId, which every query must filter by.
export function tenantScope(req, res, next) {
  if (!req.auth?.tenantId) return next(ApiError.forbidden('No tenant associated with this account'));
  req.tenantId = req.auth.tenantId;
  next();
}

// Owner panel: account approved by a super admin AND a live plan (active, or past_due while Stripe retries).
export async function requireOwnerAccess(req, res, next) {
  try {
    await expireLapsedSubscriptions();
    const tenant = await Tenant.findById(req.tenantId);
    if (!tenant) return next(ApiError.notFound('Account not found'));
    if (tenant.status !== 'active') {
      return next(new ApiError(403, 'Your account is not active', { code: 'ACCOUNT_NOT_ACTIVE', status: tenant.status }));
    }
    if (!ACCESS_STATUSES.includes(tenant.subscription?.status)) {
      return next(new ApiError(402, 'An active plan is required', { code: 'PLAN_REQUIRED' }));
    }
    req.tenant = tenant;
    next();
  } catch (err) {
    next(err);
  }
}
