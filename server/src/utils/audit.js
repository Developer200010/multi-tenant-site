import AuditLog from '../models/AuditLog.js';
import logger from './logger.js';

// Fire-and-forget audit entry. Never breaks the request if logging fails.
export function audit(req, action, { targetType, targetId, targetLabel, meta } = {}) {
  AuditLog.create({
    actorId: req.auth?.userId,
    actorRole: req.auth?.role,
    actorEmail: req.auth?.email,
    action,
    targetType,
    targetId,
    targetLabel,
    meta,
  }).catch((err) => logger.error('Audit log failed:', err.message));
}
