import LegalEvent from '../../models/LegalEvent.js';
import { LEGAL_DOCS } from '../../config/legal.js';
import logger from '../../utils/logger.js';

export const requestMeta = (req) => ({
  ip: req.ip,
  userAgent: String(req.get('user-agent') || '').slice(0, 300),
});

export async function recordView({ doc, visitorId, source, auth, meta }) {
  await LegalEvent.create({
    type: 'view', doc, version: LEGAL_DOCS[doc].version, visitorId, source,
    userId: auth?.userId || null, role: auth?.role, ...meta,
  });
}

// Stamps the consent on the user (not saved here) and returns a function that writes the events once the user exists.
export function applyConsent(user, meta) {
  const now = new Date();
  user.legal = {
    termsVersion: LEGAL_DOCS.terms.version, termsAcceptedAt: now,
    privacyVersion: LEGAL_DOCS.privacy.version, privacyAcceptedAt: now,
    ip: meta?.ip, userAgent: meta?.userAgent,
  };
}

export async function logAcceptance(user, { visitorId, source, meta } = {}) {
  try {
    await LegalEvent.insertMany(['terms', 'privacy'].map((doc) => ({
      type: 'accept', doc, version: LEGAL_DOCS[doc].version, visitorId, source,
      userId: user._id, role: user.role, ...meta,
    })));
    // Link the anonymous page views from this browser to the new account
    if (visitorId) await LegalEvent.updateMany({ visitorId, userId: null }, { userId: user._id, role: user.role });
  } catch (err) {
    logger.error('Failed to log legal acceptance', err);
  }
}

// Summary shown in the Super Admin panel for one user.
export async function consentSummary(user) {
  if (!user) return null;
  const events = await LegalEvent.find({ userId: user._id }).sort({ createdAt: -1 }).limit(20).lean();
  const views = events.filter((e) => e.type === 'view');
  const legal = user.legal || {};
  return {
    termsVersion: legal.termsVersion || null,
    termsAcceptedAt: legal.termsAcceptedAt || null,
    privacyVersion: legal.privacyVersion || null,
    privacyAcceptedAt: legal.privacyAcceptedAt || null,
    ip: legal.ip || null,
    userAgent: legal.userAgent || null,
    currentTermsVersion: LEGAL_DOCS.terms.version,
    upToDate: legal.termsVersion === LEGAL_DOCS.terms.version,
    termsViews: views.filter((e) => e.doc === 'terms').length,
    privacyViews: views.filter((e) => e.doc === 'privacy').length,
    lastViewedAt: views[0]?.createdAt || null,
    events,
  };
}

// Compact flag used in list rows.
export const consentFlag = (user) => {
  const v = user?.legal?.termsVersion;
  if (!v) return 'missing';
  return v === LEGAL_DOCS.terms.version ? 'accepted' : 'outdated';
};
