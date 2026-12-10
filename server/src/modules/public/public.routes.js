import { Router } from 'express';
import * as svc from './public.service.js';
import { optionalAuth } from '../../middleware/auth.js';
import ApiError from '../../utils/ApiError.js';
import { z } from 'zod';
import validate from '../../middleware/validate.js';
import { LEGAL_DOCS, LEGAL_DOC_IDS } from '../../config/legal.js';
import { recordView, requestMeta } from '../legal/legal.service.js';
import { authLimiter } from '../../middleware/rateLimit.js';
import { inquirySchema } from '../storefront/storefront.schemas.js';
import * as bookingSvc from '../booking/booking.service.js';
import { quoteSchema } from '../booking/booking.schemas.js';

// Public, unauthenticated endpoints for the guest site.
const router = Router();

router.get('/meta', async (req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  res.json(await svc.meta());
});

router.get('/properties', async (req, res) => res.json(await svc.search(req.query)));

router.get('/properties/:slug', optionalAuth, async (req, res) => {
  const data = await svc.detail(req.params.slug, req.auth);
  if (!data) throw ApiError.notFound('This property is not available');
  res.json(data);
});

// Live availability + price for each room of a property (booking widget & checkout)
router.get('/properties/:slug/availability', validate(quoteSchema, 'query'), async (req, res) => {
  res.json(await bookingSvc.quote(req.params.slug, req.validated));
});

// Storefronts (owner "mini websites")
router.get('/storefronts', async (req, res) => res.json(await svc.storefronts(req.query)));

router.get('/storefronts/:slug', optionalAuth, async (req, res) => {
  const data = await svc.storefrontDetail(req.params.slug, req.auth);
  if (!data) throw ApiError.notFound('This storefront is not available');
  res.json(data);
});

router.post('/storefronts/:slug/inquiries', authLimiter, validate(inquirySchema), async (req, res) => {
  if (req.body.website) return res.status(204).end(); // honeypot filled → silently drop
  await svc.createInquiry(req.params.slug, req.body, req.ip);
  res.status(201).json({ ok: true });
});

// Legal documents: current versions + view tracking (shown in Super Admin → Consents).
router.get('/legal', (req, res) => res.json(LEGAL_DOCS));

const viewSchema = z.object({
  doc: z.enum(LEGAL_DOC_IDS),
  visitorId: z.string().trim().max(64).regex(/^[\w-]+$/).optional(),
  source: z.string().trim().max(40).regex(/^[\w-]+$/).optional(),
});
router.post('/legal/view', optionalAuth, validate(viewSchema), async (req, res) => {
  await recordView({ ...req.body, auth: req.auth, meta: requestMeta(req) });
  res.status(204).end();
});

export default router;
