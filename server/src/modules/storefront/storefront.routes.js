import { Router } from 'express';
import * as svc from './storefront.service.js';
import * as schemas from './storefront.schemas.js';
import validate from '../../middleware/validate.js';
import { imageUpload, handleUploadErrors } from '../../middleware/upload.js';

// Mounted under /api/owner/storefronts — owner auth + tenant scope + owner access already applied.
const router = Router();

async function send(res, sf, status = 200) {
  res.status(status).json({ storefront: await svc.toOwnerJson(sf) });
}

router.get('/', async (req, res) => res.json(await svc.listForTenant(req.tenantId)));

router.post('/', validate(schemas.createStorefrontSchema), async (req, res) => {
  send(res, await svc.create(req.tenant, req.body), 201);
});

// Everything below acts on one storefront, always scoped to the owner's tenant
const one = Router({ mergeParams: true });
one.use(async (req, res, next) => {
  req.storefront = await svc.findForTenant(req.tenantId, req.params.storefrontId);
  next();
});
router.use('/:storefrontId', one);

one.get('/', async (req, res) => send(res, req.storefront));
one.patch('/', validate(schemas.updateStorefrontSchema), async (req, res) => send(res, await svc.update(req.storefront, req.body)));
one.delete('/', async (req, res) => {
  await svc.remove(req.storefront);
  res.status(204).end();
});
one.post('/publish', async (req, res) => send(res, await svc.publish(req.storefront)));
one.post('/unpublish', async (req, res) => send(res, await svc.unpublish(req.storefront)));

// Logo
one.post('/logo', imageUpload.single('logo'), handleUploadErrors, async (req, res) => send(res, await svc.setLogo(req.storefront, req.file)));
one.delete('/logo', async (req, res) => send(res, await svc.removeLogo(req.storefront)));

// Carousel
one.post('/slides', imageUpload.array('slides', 10), handleUploadErrors, async (req, res) => {
  send(res, await svc.addSlides(req.storefront, req.files), 201);
});
one.put('/slides/order', validate(schemas.slidesOrderSchema), async (req, res) => send(res, await svc.reorderSlides(req.storefront, req.body.order)));
one.patch('/slides/:slideId', validate(schemas.slideSchema), async (req, res) => send(res, await svc.updateSlide(req.storefront, req.params.slideId, req.body)));
one.delete('/slides/:slideId', async (req, res) => send(res, await svc.removeSlide(req.storefront, req.params.slideId)));

// Contact-form messages
one.get('/inquiries', async (req, res) => res.json({ items: await svc.listInquiries(req.storefront, req.query) }));
one.patch('/inquiries/:inquiryId', validate(schemas.inquiryReadSchema), async (req, res) => {
  res.json({ inquiry: await svc.markInquiry(req.storefront, req.params.inquiryId, req.body.read) });
});
one.delete('/inquiries/:inquiryId', async (req, res) => {
  await svc.deleteInquiry(req.storefront, req.params.inquiryId);
  res.status(204).end();
});

export default router;
