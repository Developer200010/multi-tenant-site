import mongoose from 'mongoose';
import Property from '../models/Property.js';
import Storefront from '../models/Storefront.js';
import Tenant from '../models/Tenant.js';
import { uniqueSlug } from '../utils/slugify.js';
import { copyFile } from '../utils/storage.js';
import logger from '../utils/logger.js';

// One-off data migrations. Each runs once; completed ids are stored in the "migrations" collection.
const MIGRATIONS = [
  {
    id: '2026-12-multi-property',
    // Owners can now have several properties: drop the old unique (one per tenant) index and
    // mark properties created before the "add property" wizard as fully set up.
    async up(db) {
      const props = db.collection('properties');
      const indexes = await props.indexes().catch(() => []);
      if (indexes.some((i) => i.name === 'tenantId_1' && i.unique)) await props.dropIndex('tenantId_1');
      await Property.syncIndexes();
      await props.updateMany({ setupCompletedAt: { $exists: false } }, [{ $set: { setupCompletedAt: '$createdAt' } }]);
    },
  },
  {
    id: '2026-12-storefronts',
    // Every property now lives in a storefront. Owners who already had properties get a draft
    // storefront pre-filled from their first property (carousel = copies of its photos) to review & publish.
    async up() {
      const tenantIds = await Property.find({ storefrontId: null }).distinct('tenantId');
      for (const tenantId of tenantIds) {
        let sf = await Storefront.findOne({ tenantId }).sort({ createdAt: 1 });
        if (!sf) {
          const tenant = await Tenant.findById(tenantId).lean();
          const first = await Property.findOne({ tenantId }).sort({ createdAt: 1 }).lean();
          const name = tenant?.name || first?.name || 'My storefront';
          sf = new Storefront({
            tenantId,
            name,
            slug: await uniqueSlug(Storefront, name),
            tagline: first?.tagline,
            about: first?.description,
            languages: first?.languages,
            location: {
              address: first?.address?.line1, city: first?.address?.city, region: first?.address?.region,
              postalCode: first?.address?.postalCode, country: first?.address?.country || 'IT',
            },
            contact: { phone: first?.contact?.phone, email: first?.contact?.email, website: first?.contact?.website },
          });
          for (const photo of (first?.photos || []).slice(0, 5)) {
            const url = await copyFile(photo.url, `tenants/${tenantId}/storefronts/${sf._id}/slides`);
            if (url) sf.slides.push({ url });
          }
          await sf.save();
        }
        await Property.updateMany({ tenantId, storefrontId: null }, { storefrontId: sf._id });
      }
    },
  },
];

export async function runMigrations() {
  const db = mongoose.connection.db;
  const done = db.collection('migrations');
  for (const m of MIGRATIONS) {
    if (await done.findOne({ _id: m.id })) continue;
    await m.up(db);
    await done.insertOne({ _id: m.id, ranAt: new Date() });
    logger.info(`Migration applied: ${m.id}`);
  }
}
