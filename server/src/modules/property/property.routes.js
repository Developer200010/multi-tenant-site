import { Router } from 'express';
import * as svc from './property.service.js';
import * as schemas from './property.schemas.js';
import validate from '../../middleware/validate.js';
import { imageUpload, handleUploadErrors } from '../../middleware/upload.js';

// Mounted under /api/owner/properties — owner auth + tenant scope + owner access already applied.
const router = Router();

async function sendProperty(res, property, status = 200) {
  res.status(status).json({ property, checklist: await svc.checklist(property) });
}

// The owner's properties (table) + plan usage
router.get('/', async (req, res) => res.json(await svc.listForTenant(req.tenant)));

// Wizard step 1 creates the property (name + type required)
router.post('/', validate(schemas.createPropertySchema), async (req, res) => {
  sendProperty(res, await svc.create(req.tenant, req.body), 201);
});

// Everything below acts on one property, always scoped to the owner's tenant
const one = Router({ mergeParams: true });
one.use(async (req, res, next) => {
  req.property = await svc.findForTenant(req.tenantId, req.params.propertyId);
  next();
});
router.use('/:propertyId', one);

one.get('/', async (req, res) => sendProperty(res, req.property));
one.delete('/', async (req, res) => {
  await svc.remove(req.property);
  res.status(204).end();
});
one.post('/complete-setup', async (req, res) => sendProperty(res, await svc.completeSetup(req.property)));

one.patch('/', validate(schemas.updatePropertySchema), async (req, res) => {
  sendProperty(res, await svc.update(req.property, req.body));
});

one.post('/publish', async (req, res) => sendProperty(res, await svc.publish(req.property)));
one.post('/unpublish', async (req, res) => sendProperty(res, await svc.unpublish(req.property)));

// Photos
one.post('/photos', imageUpload.array('photos', 10), handleUploadErrors, async (req, res) => {
  sendProperty(res, await svc.addPhotos(req.property, req.files), 201);
});
one.put('/photos/order', validate(schemas.photosOrderSchema), async (req, res) => {
  sendProperty(res, await svc.reorderPhotos(req.property, req.body.order));
});
one.patch('/photos/:photoId', validate(schemas.photoCaptionSchema), async (req, res) => {
  sendProperty(res, await svc.captionPhoto(req.property, req.params.photoId, req.body.caption));
});
one.delete('/photos/:photoId', async (req, res) => {
  sendProperty(res, await svc.removePhoto(req.property, req.params.photoId));
});

// Rooms
one.get('/rooms', async (req, res) => res.json({ rooms: await svc.listRooms(req.property) }));
one.post('/rooms', validate(schemas.createRoomSchema), async (req, res) => {
  res.status(201).json({ room: await svc.createRoom(req.tenant, req.property, req.body) });
});
one.patch('/rooms/:roomId', validate(schemas.updateRoomSchema), async (req, res) => {
  res.json({ room: await svc.updateRoom(req.tenant, req.property, req.params.roomId, req.body) });
});
one.delete('/rooms/:roomId', async (req, res) => {
  await svc.deleteRoom(req.property, req.params.roomId);
  res.status(204).end();
});
one.post('/rooms/:roomId/photos', imageUpload.array('photos', 10), handleUploadErrors, async (req, res) => {
  res.status(201).json({ room: await svc.addRoomPhotos(req.property, req.params.roomId, req.files) });
});
one.delete('/rooms/:roomId/photos/:photoId', async (req, res) => {
  res.json({ room: await svc.removeRoomPhoto(req.property, req.params.roomId, req.params.photoId) });
});

export default router;
